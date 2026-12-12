import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/config/db.js";
import { loginAs, resetDb } from "./helpers.js";

// Les dépenses du patron (06/12) : catégories libres, saisie à la main, charges fixes cochées chaque mois, correction et
// annulation avec trace, et leur place dans le bénéfice net de l'historique.
const at = (algiers: string) => new Date(`${algiers}+01:00`);

beforeEach(async () => {
  await resetDb();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(at("2026-12-10T10:00"));
});
afterEach(() => vi.useRealTimers());

async function admin() {
  return (await loginAs("admin")).agent;
}
async function category(agent: Awaited<ReturnType<typeof admin>>, body: object) {
  return (await agent.post("/admin/expense-categories").send(body).expect(201)).body.data as { id: number };
}

describe("catégories", () => {
  it("le patron crée, renomme et archive ses catégories ; deux du même nom sont refusées", async () => {
    const agent = await admin();
    const loyer = await category(agent, { name: "Loyer", fixedAmount: 60000, fixedPeriod: "month" });
    await agent.post("/admin/expense-categories").send({ name: "Loyer" }).expect(409);
    await agent.patch(`/admin/expense-categories/${loyer.id}`).send({ name: "Loyer magasin" }).expect(200);
    const archived = await agent.patch(`/admin/expense-categories/${loyer.id}`).send({ archived: true }).expect(200);
    expect(archived.body.data.archivedAt).not.toBeNull();
  });

  it("le patron supprime pour de bon une catégorie sans dépense, archivée ou non", async () => {
    const agent = await admin();
    const erreur = await category(agent, { name: "Erreur de frappe" });
    const ancienne = await category(agent, { name: "Ancienne" });
    await agent.patch(`/admin/expense-categories/${ancienne.id}`).send({ archived: true }).expect(200);
    await agent.delete(`/admin/expense-categories/${erreur.id}`).expect(200);
    await agent.delete(`/admin/expense-categories/${ancienne.id}`).expect(200);
    expect((await agent.get("/admin/expense-categories").expect(200)).body.data).toEqual([]);
    await agent.delete(`/admin/expense-categories/${erreur.id}`).expect(404);
  });

  it("refuse de supprimer une catégorie qui a une dépense, même annulée, et dit combien : on l'archive", async () => {
    const agent = await admin();
    const cat = await category(agent, { name: "Divers" });
    const expense = (await agent.post("/admin/expenses").send({ categoryId: cat.id, description: "x", amount: 100, spentOn: "2026-12-10" }).expect(201)).body.data;
    const refused = await agent.delete(`/admin/expense-categories/${cat.id}`).expect(409);
    expect(refused.body.error.message).toContain("1 dépense");
    await agent.post(`/admin/expenses/${expense.id}/void`).send({ reason: "erreur" }).expect(200);
    await agent.delete(`/admin/expense-categories/${cat.id}`).expect(409);
    await agent.patch(`/admin/expense-categories/${cat.id}`).send({ archived: true }).expect(200);
    expect(await prisma.expenseCategory.count()).toBe(1);
  });

  it("l'admin supprime une dépense pour de bon, annulée ou non, et une charge cochée se décoche", async () => {
    const agent = await admin();
    const cat = await category(agent, { name: "Loyer", fixedAmount: 60000, fixedPeriod: "month" });
    const manual = (await agent.post("/admin/expenses").send({ categoryId: cat.id, description: "x", amount: 100, spentOn: "2026-12-10" }).expect(201)).body.data;
    await agent.post(`/admin/expenses/${manual.id}/void`).send({ reason: "erreur" }).expect(200);
    await agent.delete(`/admin/expenses/${manual.id}`).expect(200);
    await agent.delete(`/admin/expenses/${manual.id}`).expect(404);
    expect(await prisma.expense.count()).toBe(0);
    expect(await prisma.expenseChange.count()).toBe(0);

    const ticked = (await agent.post("/admin/expenses/charges/tick").send({ categoryId: cat.id, period: "2026-12" }).expect(201)).body.data;
    await agent.delete(`/admin/expenses/${ticked.id}`).expect(200);
    const charges = (await agent.get("/admin/expenses/charges").query({ period: "2026-12" }).expect(200)).body.data;
    expect(charges[0].expense).toBeNull();
  });

  it("l'admin supprime une catégorie avec toutes ses dépenses (force), la liste dit combien", async () => {
    const agent = await admin();
    const cat = await category(agent, { name: "Divers" });
    for (const description of ["a", "b"]) {
      await agent.post("/admin/expenses").send({ categoryId: cat.id, description, amount: 100, spentOn: "2026-12-10" }).expect(201);
    }
    expect((await agent.get("/admin/expense-categories").expect(200)).body.data[0].expenseCount).toBe(2);
    await agent.delete(`/admin/expense-categories/${cat.id}`).expect(409);
    const done = await agent.delete(`/admin/expense-categories/${cat.id}`).query({ force: "1" }).expect(200);
    expect(done.body.data).toEqual({ id: cat.id, deletedExpenses: 2 });
    expect(await prisma.expense.count()).toBe(0);
    expect(await prisma.expenseCategory.count()).toBe(0);
  });

  it("l'admin vide les dépenses d'une période d'un coup, sans toucher aux autres", async () => {
    const agent = await admin();
    const cat = await category(agent, { name: "Divers" });
    for (const spentOn of ["2026-11-30", "2026-12-01", "2026-12-10"]) {
      await agent.post("/admin/expenses").send({ categoryId: cat.id, description: spentOn, amount: 100, spentOn }).expect(201);
    }
    const done = await agent.delete("/admin/expenses").query({ from: "2026-12-01", to: "2026-12-31" }).expect(200);
    expect(done.body.data).toEqual({ deleted: 2 });
    expect((await prisma.expense.findMany()).map((expense) => expense.description)).toEqual(["2026-11-30"]);
    const { agent: seller } = await loginAs("seller", "seller-clear@test.dz");
    await seller.delete("/admin/expenses").query({ from: "2026-11-01", to: "2026-11-30" }).expect(403);
  });

  it("supprimer une dépense est réservé à l'admin", async () => {
    const agent = await admin();
    const cat = await category(agent, { name: "Divers" });
    const expense = (await agent.post("/admin/expenses").send({ categoryId: cat.id, description: "x", amount: 100, spentOn: "2026-12-10" }).expect(201)).body.data;
    const { agent: seller } = await loginAs("seller", "seller-del-expense@test.dz");
    await seller.delete(`/admin/expenses/${expense.id}`).expect(403);
  });

  it("la suppression d'une catégorie est réservée à l'admin", async () => {
    const agent = await admin();
    const cat = await category(agent, { name: "Divers" });
    const { agent: seller } = await loginAs("seller", "seller-expenses@test.dz");
    await seller.delete(`/admin/expense-categories/${cat.id}`).expect(403);
  });

  it("un achat de marchandise n'est pas une charge fixe", async () => {
    const agent = await admin();
    await agent.post("/admin/expense-categories").send({ name: "Achat PC", isGoods: true, fixedAmount: 1000, fixedPeriod: "month" }).expect(400);
  });
});

describe("dépenses", () => {
  it("enregistre, liste et totalise : charges, achats de marchandise, cumul par catégorie", async () => {
    const agent = await admin();
    const elec = await category(agent, { name: "Électricité" });
    const pc = await category(agent, { name: "Achat PC", isGoods: true });
    await agent.post("/admin/expenses").send({ categoryId: elec.id, description: "Facture", amount: 8000, spentOn: "2026-12-03" }).expect(201);
    await agent.post("/admin/expenses").send({ categoryId: pc.id, description: "5 PC", amount: 500000, spentOn: "2026-12-05" }).expect(201);
    await agent.post("/admin/expenses").send({ categoryId: elec.id, description: "Rallonge", amount: 2000, spentOn: "2026-11-30" }).expect(201);

    const december = (await agent.get("/admin/expenses?from=2026-12-01&to=2026-12-31").expect(200)).body.data;
    expect(december.expenses).toHaveLength(2);
    expect(december.totals).toMatchObject({ total: 508000, operating: 8000, stock: 500000 });
    expect(december.totals.byCategory[0]).toMatchObject({ name: "Achat PC", total: 500000 });
  });

  it("refuse une date dans le futur, un montant à 0 et une catégorie archivée", async () => {
    const agent = await admin();
    const cat = await category(agent, { name: "Divers" });
    const base = { categoryId: cat.id, description: "x", amount: 100, spentOn: "2026-12-10" };
    await agent.post("/admin/expenses").send({ ...base, spentOn: "2026-12-11" }).expect(400);
    await agent.post("/admin/expenses").send({ ...base, amount: 0 }).expect(400);
    await agent.patch(`/admin/expense-categories/${cat.id}`).send({ archived: true }).expect(200);
    await agent.post("/admin/expenses").send(base).expect(409);
  });

  it("une correction écrit une trace, une annulation garde la ligne mais ne la compte plus", async () => {
    const agent = await admin();
    const cat = await category(agent, { name: "Divers" });
    const created = (await agent.post("/admin/expenses").send({ categoryId: cat.id, description: "Réparation porte", amount: 5000, spentOn: "2026-12-04" }).expect(201)).body.data;

    await agent.patch(`/admin/expenses/${created.id}`).send({ amount: 6000 }).expect(200);
    await agent.post(`/admin/expenses/${created.id}/void`).send({ reason: "Saisie en double" }).expect(200);
    await agent.post(`/admin/expenses/${created.id}/void`).send({ reason: "Encore" }).expect(409);
    await agent.patch(`/admin/expenses/${created.id}`).send({ amount: 7000 }).expect(409);

    const month = (await agent.get("/admin/expenses?from=2026-12-01&to=2026-12-31").expect(200)).body.data;
    expect(month.expenses).toHaveLength(1);
    expect(month.expenses[0].voidedAt).not.toBeNull();
    expect(month.expenses[0].changes.map((c: { summary: string }) => c.summary)).toEqual(["Corrigée : montant 5 000 DA → 6 000 DA", "Annulée : Saisie en double"]);
    expect(month.totals.total).toBe(0);
  });
});

describe("charges fixes du mois", () => {
  it("se cochent, se décochent, ne se cochent pas deux fois et pas pour un mois à venir", async () => {
    const agent = await admin();
    const loyer = await category(agent, { name: "Loyer", fixedAmount: 60000, fixedPeriod: "month" });
    await category(agent, { name: "Divers" });

    let charges = (await agent.get("/admin/expenses/charges?period=2026-12").expect(200)).body.data;
    expect(charges).toHaveLength(1);
    expect(charges[0]).toMatchObject({ name: "Loyer", usualAmount: 60000, expense: null });

    const ticked = (await agent.post("/admin/expenses/charges/tick").send({ categoryId: loyer.id, period: "2026-12" }).expect(201)).body.data;
    expect(ticked).toMatchObject({ amount: 60000, chargePeriod: "2026-12" });
    await agent.post("/admin/expenses/charges/tick").send({ categoryId: loyer.id, period: "2026-12" }).expect(409);
    await agent.post("/admin/expenses/charges/tick").send({ categoryId: loyer.id, period: "2027-01" }).expect(400);

    charges = (await agent.get("/admin/expenses/charges?period=2026-12").expect(200)).body.data;
    expect(charges[0].expense).toMatchObject({ id: ticked.id, amount: 60000 });

    await agent.post(`/admin/expenses/${ticked.id}/void`).send({ reason: "Case décochée" }).expect(200);
    charges = (await agent.get("/admin/expenses/charges?period=2026-12").expect(200)).body.data;
    expect(charges[0].expense).toBeNull();
    // Re-cocher après avoir décoché est permis, avec le montant réel du mois.
    await agent.post("/admin/expenses/charges/tick").send({ categoryId: loyer.id, period: "2026-12", amount: 65000 }).expect(201);
  });

  it("un mois passé rattrapé est daté du 1er de ce mois", async () => {
    const agent = await admin();
    const loyer = await category(agent, { name: "Loyer", fixedAmount: 60000, fixedPeriod: "month" });
    const past = (await agent.post("/admin/expenses/charges/tick").send({ categoryId: loyer.id, period: "2026-11" }).expect(201)).body.data;
    expect(past.spentOn.slice(0, 10)).toBe("2026-11-01");
  });
});

describe("charges fixes de l'année", () => {
  it("un loyer annuel se coche une fois par année, avec sa date exacte, et n'apparaît pas dans les charges du mois", async () => {
    const agent = await admin();
    const loyer = await category(agent, { name: "Loyer annuel", fixedAmount: 720000, fixedPeriod: "year" });
    await category(agent, { name: "Électricité", fixedAmount: 8000, fixedPeriod: "month" });

    const yearly = (await agent.get("/admin/expenses/charges?period=2026").expect(200)).body.data;
    expect(yearly.map((charge: { name: string }) => charge.name)).toEqual(["Loyer annuel"]);
    const monthly = (await agent.get("/admin/expenses/charges?period=2026-12").expect(200)).body.data;
    expect(monthly.map((charge: { name: string }) => charge.name)).toEqual(["Électricité"]);

    const ticked = (await agent.post("/admin/expenses/charges/tick").send({ categoryId: loyer.id, period: "2026" }).expect(201)).body.data;
    expect(ticked).toMatchObject({ amount: 720000, chargePeriod: "2026" });
    expect(ticked.spentOn.slice(0, 10)).toBe("2026-12-10");
    await agent.post("/admin/expenses/charges/tick").send({ categoryId: loyer.id, period: "2026" }).expect(409);
    // La dépense compte à sa date : le mois où elle a été payée, et l'année.
    const december = (await agent.get("/admin/expenses?from=2026-12-01&to=2026-12-31").expect(200)).body.data;
    expect(december.totals.operating).toBe(720000);
    const yearlyCharges = (await agent.get("/admin/expenses/charges?period=2026").expect(200)).body.data;
    expect(yearlyCharges[0].expense).toMatchObject({ id: ticked.id });
  });

  it("une année passée rattrapée est datée du 1er janvier ; une année à venir, ou une charge cochée à la mauvaise période, est refusée", async () => {
    const agent = await admin();
    const yearly = await category(agent, { name: "Assurance", fixedAmount: 30000, fixedPeriod: "year" });
    const monthly = await category(agent, { name: "Internet", fixedAmount: 3000, fixedPeriod: "month" });
    const past = (await agent.post("/admin/expenses/charges/tick").send({ categoryId: yearly.id, period: "2025" }).expect(201)).body.data;
    expect(past.spentOn.slice(0, 10)).toBe("2025-01-01");
    await agent.post("/admin/expenses/charges/tick").send({ categoryId: yearly.id, period: "2027" }).expect(400);
    await agent.post("/admin/expenses/charges/tick").send({ categoryId: yearly.id, period: "2026-12" }).expect(400);
    await agent.post("/admin/expenses/charges/tick").send({ categoryId: monthly.id, period: "2026" }).expect(400);
  });

  it("un montant fixe sans périodicité (ou l'inverse) est refusé", async () => {
    const agent = await admin();
    await agent.post("/admin/expense-categories").send({ name: "A", fixedAmount: 1000 }).expect(400);
    await agent.post("/admin/expense-categories").send({ name: "B", fixedPeriod: "year" }).expect(400);
  });
});

describe("dans l'historique", () => {
  it("donne les charges (qui diminuent le bénéfice) et les achats de marchandise (à part), sans les annulées", async () => {
    const agent = await admin();
    const elec = await category(agent, { name: "Électricité" });
    const pc = await category(agent, { name: "Achat PC", isGoods: true });
    await agent.post("/admin/expenses").send({ categoryId: elec.id, description: "Facture", amount: 8000, spentOn: "2026-12-03" }).expect(201);
    await agent.post("/admin/expenses").send({ categoryId: pc.id, description: "5 PC", amount: 500000, spentOn: "2026-12-05" }).expect(201);
    const gone = (await agent.post("/admin/expenses").send({ categoryId: elec.id, description: "Erreur", amount: 99999, spentOn: "2026-12-06" }).expect(201)).body.data;
    await agent.post(`/admin/expenses/${gone.id}/void`).send({ reason: "Erreur" }).expect(200);

    const history = (await agent.get("/admin/history?from=2026-12-01&to=2026-12-31").expect(200)).body.data;
    expect(history.totals.expenses).toEqual({ operating: 8000, stock: 500000 });
    expect(await prisma.expense.count()).toBe(3);
  });
});
