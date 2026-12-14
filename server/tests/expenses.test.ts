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
    const loyer = await category(agent, { name: "Loyer", fixedAmount: 60000, fixedPeriod: "month", fixedEvery: 1, fixedStart: "2026-12-01" });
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
    const cat = await category(agent, { name: "Loyer", fixedAmount: 60000, fixedPeriod: "month", fixedEvery: 1, fixedStart: "2026-12-01" });
    const manual = (await agent.post("/admin/expenses").send({ categoryId: cat.id, description: "x", amount: 100, spentOn: "2026-12-10" }).expect(201)).body.data;
    await agent.post(`/admin/expenses/${manual.id}/void`).send({ reason: "erreur" }).expect(200);
    await agent.delete(`/admin/expenses/${manual.id}`).expect(200);
    await agent.delete(`/admin/expenses/${manual.id}`).expect(404);
    expect(await prisma.expense.count()).toBe(0);
    expect(await prisma.expenseChange.count()).toBe(0);

    const paid = (await agent.post("/admin/expenses/charges/pay").send({ categoryId: cat.id, dueOn: "2026-12-01", paidOn: "2026-12-10" }).expect(201)).body.data;
    await agent.delete(`/admin/expenses/${paid.id}`).expect(200);
    const charges = (await agent.get("/admin/expenses/charges").expect(200)).body.data;
    expect(charges[0]).toMatchObject({ nextDue: "2026-12-01", lastPayment: null });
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
    await agent.post("/admin/expense-categories").send({ name: "Achat PC", isGoods: true, fixedAmount: 1000, fixedPeriod: "month", fixedEvery: 1, fixedStart: "2026-12-01" }).expect(400);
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

const rent = { name: "Loyer", fixedAmount: 600000, fixedPeriod: "month", fixedEvery: 12, fixedStart: "2026-03-15" };

describe("charges fixes", () => {
  it("tous les N mois à partir de la première échéance : on paie à la date voulue, une seule fois par échéance", async () => {
    const agent = await admin();
    const loyer = await category(agent, { ...rent, fixedEvery: 6 });
    await category(agent, { name: "Divers" });

    let charges = (await agent.get("/admin/expenses/charges").expect(200)).body.data;
    expect(charges).toHaveLength(1);
    expect(charges[0]).toMatchObject({ name: "Loyer", usualAmount: 600000, every: 6, unit: "month", nextDue: "2026-03-15", overdue: true, lastPayment: null });

    const pay = { categoryId: loyer.id, dueOn: "2026-03-15", paidOn: "2026-04-02" };
    const paid = (await agent.post("/admin/expenses/charges/pay").send(pay).expect(201)).body.data;
    expect(paid).toMatchObject({ amount: 600000, chargePeriod: "2026-03-15", coveredMonths: 6 });
    expect(paid.spentOn.slice(0, 10)).toBe("2026-04-02");
    await agent.post("/admin/expenses/charges/pay").send(pay).expect(409);

    charges = (await agent.get("/admin/expenses/charges").expect(200)).body.data;
    expect(charges[0]).toMatchObject({ nextDue: "2026-09-15", lastPayment: { id: paid.id, paidOn: "2026-04-02", dueOn: "2026-03-15" } });

    await agent.post(`/admin/expenses/${paid.id}/void`).send({ reason: "Paiement annulé" }).expect(200);
    charges = (await agent.get("/admin/expenses/charges").expect(200)).body.data;
    expect(charges[0].nextDue).toBe("2026-03-15");
    await agent.post("/admin/expenses/charges/pay").send({ ...pay, amount: 650000 }).expect(201);
  });

  it("refuse un paiement daté du futur, un jour hors échéancier et une catégorie ordinaire", async () => {
    const agent = await admin();
    const loyer = await category(agent, rent);
    const divers = await category(agent, { name: "Divers" });
    const pay = { categoryId: loyer.id, dueOn: "2026-03-15", paidOn: "2026-12-10" };
    await agent.post("/admin/expenses/charges/pay").send({ ...pay, paidOn: "2026-12-11" }).expect(400);
    await agent.post("/admin/expenses/charges/pay").send({ ...pay, dueOn: "2026-04-15" }).expect(400);
    await agent.post("/admin/expenses/charges/pay").send({ ...pay, categoryId: divers.id }).expect(400);
  });

  it("un montant fixe sans rythme ni première échéance est refusé", async () => {
    const agent = await admin();
    await agent.post("/admin/expense-categories").send({ name: "A", fixedAmount: 1000 }).expect(400);
    await agent.post("/admin/expense-categories").send({ name: "B", fixedPeriod: "year" }).expect(400);
    await agent.post("/admin/expense-categories").send({ ...rent, fixedStart: null }).expect(400);
  });

  it("un loyer d'un an sort d'un coup des dépenses mais pèse 1/12 sur chaque mois couvert", async () => {
    const agent = await admin();
    const loyer = await category(agent, rent);
    await agent.post("/admin/expenses/charges/pay").send({ categoryId: loyer.id, dueOn: "2026-03-15", paidOn: "2026-03-20" }).expect(201);

    const march = (await agent.get("/admin/expenses?from=2026-03-01&to=2026-03-31").expect(200)).body.data;
    expect(march.totals.operating).toBe(600000);
    expect(march.counted).toBe(50000);
    expect(march.shares).toEqual([{ name: "Loyer", amount: 50000 }]);
    const december = (await agent.get("/admin/history?from=2026-12-01&to=2026-12-31").expect(200)).body.data;
    expect(december.totals.expenses).toEqual({ operating: 50000, stock: 0 });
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
