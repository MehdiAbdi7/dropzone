import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/config/db.js";
import { createCatalog, loginAs, partCategoryId, resetDb } from "./helpers.js";
import { adminAgent, makePart, stockOf, type Agent } from "./repairHelpers.js";

// Les pièces d'une reprise (atelier, étape 6, cahier §8) : démonter une reprise à 0 DA pour récupérer des pièces, ou
// utiliser des pièces du stock pour remettre une reprise en état.
let catalog: Awaited<ReturnType<typeof createCatalog>>;
let dailyNumber = 0;

beforeEach(async () => {
  await resetDb();
  catalog = await createCatalog();
  dailyNumber = 0;
});

// Une reprise (avec sa commande d'échange) : à 0 DA par défaut, comme celle d'un remplacement sous garantie.
async function tradeInRow(over: { price?: number; repairCost?: number; listedAt?: Date | null; linked?: boolean } = {}) {
  dailyNumber += 1;
  const order = await prisma.order.create({
    data: {
      fullName: "Karim Benali",
      phone: "0550123456",
      type: "exchange",
      status: "picked_up",
      dailyNumber,
      businessDate: new Date("2026-11-16"),
      subtotal: 0,
      shippingFee: 0,
      total: 0,
      tradeIns: {
        create: { deviceModelId: catalog.iphone.id, color: "Titane naturel", price: over.price ?? 0, repairCost: over.repairCost ?? 0, listedAt: over.listedAt ?? null, sheet: {} },
      },
    },
    select: { id: true, tradeIns: { select: { id: true } } },
  });
  // Par défaut, la reprise vient d'un remplacement sous garantie (une fiche lui est liée) : seule celle-là se démonte.
  if (over.linked !== false) {
    await prisma.repair.create({
      data: {
        dailyNumber: order.id,
        businessDate: new Date("2026-01-01T00:00:00Z"),
        fullName: "Karim Benali",
        phone: "0550123456",
        deviceName: "iPhone 15 Pro Max",
        issue: "Ne s'allume plus",
        underWarranty: true,
        warrantyEndsAt: new Date("2027-03-01T00:00:00Z"),
        status: "returned",
        returnedOn: new Date("2026-11-16T00:00:00Z"),
        paidAmount: 0,
        partsCost: 0,
        replacementOrderId: order.id,
      },
    });
  }
  return { orderId: order.id, id: order.tradeIns[0].id };
}

const dismantle = (agent: Agent, id: number, parts: object[]) => agent.post(`/admin/trade-ins/${id}/dismantle`).send({ parts });
const usePart = (agent: Agent, id: number, partId: number, quantity: number, replacedPart?: string) =>
  agent.post(`/admin/trade-ins/${id}/parts`).send({ partId, quantity, ...(replacedPart ? { replacedPart } : {}) });
const partRow = (id: number) => prisma.part.findUniqueOrThrow({ where: { id } });
const row = (id: number) => prisma.tradeIn.findUniqueOrThrow({ where: { id } });
const recovered = async (over: Record<string, unknown> = {}) => ({
  name: "Batterie iPhone 15 Pro Max",
  categoryId: await partCategoryId(),
  salePrice: 9_000,
  batteryHealth: 90,
  quantity: 1,
  unitCost: 6_000,
  ...over,
});

describe("POST /admin/trade-ins/:id/dismantle", () => {
  it("répartit le prix entre les pièces, note la perte et garde la reprise hors de la liste", async () => {
    const agent = await adminAgent();
    const reprise = await tradeInRow({ price: 90_000, linked: false });

    const response = await dismantle(agent, reprise.id, [
      await recovered(),
      await recovered({ name: "Caméra arrière iPhone 15 Pro Max", batteryHealth: null, unitCost: 15_000 }),
      await recovered({ name: "Écran iPhone 15 Pro Max", batteryHealth: null, unitCost: 45_000 }),
    ]);
    expect(response.status, JSON.stringify(response.body)).toBe(200);
    expect(response.body.data).toEqual({ id: reprise.id, added: 3 });
    expect(await row(reprise.id)).toMatchObject({ dismantleLoss: 24_000 });
    expect((await agent.get("/admin/trade-ins")).body.data).toEqual([]);

    const battery = await prisma.part.findFirstOrThrow({ where: { name: { startsWith: "Batterie" } }, include: { compatibleModels: true } });
    expect(battery).toMatchObject({ salvaged: true, compatible: false, batteryHealth: 90, stock: 1, purchasePrice: 6_000, salePrice: 9_000 });
    expect(battery.compatibleModels.map((model) => model.id)).toEqual([catalog.iphone.id]);

    // La perte se retranche du bénéfice : au tableau de bord et dans l'Historique.
    const overview = (await agent.get("/admin/stats/overview").query({ days: 7 })).body.data;
    expect(overview.series.at(-1).profit).toBe(-24_000);
    const today = overview.series.at(-1).date;
    const history = (await agent.get("/admin/history").query({ from: today, to: today })).body.data;
    expect(history.totals.profit).toBe(-24_000);
    expect(history.totals.dismantleLoss).toBe(24_000);
    expect(await prisma.moneyMovement.count()).toBe(0);
  });

  it("une neuve et une récupérée du même nom restent deux lignes ; le même état s'additionne au prix moyen", async () => {
    const agent = await adminAgent();
    const fresh = await makePart("Batterie iPhone 15 Pro Max", 2, 8_000, 12_000);
    const first = await tradeInRow({ price: 90_000 });
    const second = await tradeInRow({ price: 90_000 });
    expect((await dismantle(agent, first.id, [await recovered({ unitCost: 4_000 })])).status).toBe(200);
    expect((await dismantle(agent, second.id, [await recovered({ unitCost: 6_000 })])).status).toBe(200);

    expect(await partRow(fresh.id)).toMatchObject({ stock: 2, purchasePrice: 8_000, salvaged: false });
    expect(await prisma.part.findMany({ where: { salvaged: true } })).toMatchObject([{ stock: 2, purchasePrice: 5_000, batteryHealth: 90 }]);
  });

  describe("refus : rien n'est écrit", () => {
    const untouched = async (id: number) => {
      expect(await prisma.part.count()).toBe(0);
      expect((await row(id)).dismantledAt).toBeNull();
    };

    it("des pièces qui valent plus que l'appareil", async () => {
      const agent = await adminAgent();
      const reprise = await tradeInRow({ price: 5_000 });
      expect((await dismantle(agent, reprise.id, [await recovered()])).status).toBe(409);
      await untouched(reprise.id);
    });

    it("une reprise déjà en vente", async () => {
      const agent = await adminAgent();
      const reprise = await tradeInRow({ price: 90_000, listedAt: new Date() });
      expect((await dismantle(agent, reprise.id, [await recovered()])).status).toBe(409);
      await untouched(reprise.id);
    });

    it("une reprise inconnue, ou un corps invalide", async () => {
      const agent = await adminAgent();
      const reprise = await tradeInRow({ price: 90_000 });
      expect((await dismantle(agent, 999_999, [await recovered()])).status).toBe(404);
      expect((await dismantle(agent, reprise.id, [])).status).toBe(400);
      expect((await dismantle(agent, reprise.id, [await recovered({ quantity: 0 })])).status).toBe(400);
      expect((await dismantle(agent, reprise.id, [await recovered(), await recovered()])).status).toBe(400);
      await untouched(reprise.id);
    });

    it("démontée une fois, elle ne se démonte, ne se répare ni ne se vend plus, et son échange reste", async () => {
      const agent = await adminAgent();
      const part = await makePart("Nappe", 2);
      const reprise = await tradeInRow({ price: 90_000, linked: false });
      expect((await dismantle(agent, reprise.id, [await recovered()])).status).toBe(200);
      expect((await dismantle(agent, reprise.id, [await recovered()])).status).toBe(409);
      expect((await usePart(agent, reprise.id, part.id, 1)).status).toBe(409);
      expect((await agent.post(`/admin/trade-ins/${reprise.id}/publish`).send({ price: 100_000 })).status).toBe(409);
      expect((await agent.delete(`/admin/orders/${reprise.orderId}`)).status).toBe(409);
    });
  });

  it("deux démontages en même temps : un seul passe", async () => {
    const agent = await adminAgent();
    const reprise = await tradeInRow({ price: 90_000 });
    const line = await recovered();
    const results = await Promise.all([dismantle(agent, reprise.id, [line]), dismantle(agent, reprise.id, [line])]);
    expect(results.map((result) => result.status).sort()).toEqual([200, 409]);
    expect(await prisma.part.findMany()).toMatchObject([{ stock: 1 }]);
  });

  it("au technicien aussi, pas au vendeur", async () => {
    const reprise = await tradeInRow({ price: 90_000 });
    await prisma.tradeIn.update({ where: { id: reprise.id }, data: { repairCost: 5_500 } });
    const seller = (await loginAs("seller", "vendeur@test.dz")).agent;
    expect((await dismantle(seller, reprise.id, [await recovered()])).status).toBe(403);
    const technician = (await loginAs("technician", "tech@test.dz")).agent;
    // Le technicien voit ce que les pièces posées ont coûté, sinon sa perte serait fausse ; le vendeur non.
    expect((await technician.get("/admin/trade-ins")).body.data[0].repairCost).toBe(5_500);
    expect((await seller.get("/admin/trade-ins")).body.data[0]).not.toHaveProperty("repairCost");
    expect((await dismantle(technician, reprise.id, [await recovered()])).status).toBe(200);
  });
});

describe("POST /admin/trade-ins/:id/parts", () => {
  it("la fiche dit la pièce remplacée, compatible ou non, et la santé de la batterie posée", async () => {
    const agent = await adminAgent();
    const reprise = await tradeInRow({ price: 150_000 });
    const used = await makePart("Batterie occasion", 2);
    await prisma.part.update({ where: { id: used.id }, data: { salvaged: true, compatible: true, batteryHealth: 90 } });
    expect((await usePart(agent, reprise.id, used.id, 1, "Batterie")).status).toBe(200);
    expect((await row(reprise.id)).sheet).toMatchObject({ replacedParts: ["Batterie"], compatibleParts: ["Batterie"], batteryHealth: 90 });

    // Une neuve d'origine sans pourcentage : la batterie redevient à 100 % et n'est plus « compatible ».
    const fresh = await makePart("Batterie neuve", 2);
    expect((await usePart(agent, reprise.id, fresh.id, 1, "Batterie")).status).toBe(200);
    expect((await row(reprise.id)).sheet).toMatchObject({ replacedParts: ["Batterie"], compatibleParts: [], batteryHealth: 100 });
  });

  it("sans pièce remplacée à noter, la fiche ne change pas", async () => {
    const agent = await adminAgent();
    const reprise = await tradeInRow({ price: 150_000 });
    const part = await makePart("Vis", 5);
    expect((await usePart(agent, reprise.id, part.id, 1)).status).toBe(200);
    expect((await row(reprise.id)).sheet).toEqual({});
  });

  it("la pièce sort du stock et son prix d'achat s'ajoute aux frais de remise en état", async () => {
    const agent = await adminAgent();
    const part = await makePart("Batterie iPhone 13", 5, 3_500, 6_000);
    const reprise = await tradeInRow({ price: 150_000 });

    const first = await usePart(agent, reprise.id, part.id, 2);
    expect(first.status, JSON.stringify(first.body)).toBe(200);
    expect(first.body.data).toEqual({ id: reprise.id, repairCost: 7_000 });
    expect(await stockOf(part.id)).toBe(3);
    const movement = await prisma.partMovement.findFirstOrThrow({ where: { kind: "trade_in_use" } });
    expect(movement).toMatchObject({ partId: part.id, delta: -2, stockAfter: 3, tradeInId: reprise.id });

    // Un deuxième emploi s'ajoute au premier.
    expect((await usePart(agent, reprise.id, part.id, 1)).body.data.repairCost).toBe(10_500);
    expect((await prisma.tradeIn.findUniqueOrThrow({ where: { id: reprise.id } })).repairCost).toBe(10_500);
  });

  it("un stock insuffisant nomme la pièce et n'écrit rien", async () => {
    const agent = await adminAgent();
    const part = await makePart("Batterie iPhone 13", 1);
    const reprise = await tradeInRow({ price: 150_000 });
    const response = await usePart(agent, reprise.id, part.id, 2);
    expect(response.status).toBe(409);
    expect(response.body.error.message).toContain("Batterie iPhone 13");
    expect(await stockOf(part.id)).toBe(1);
    expect((await prisma.tradeIn.findUniqueOrThrow({ where: { id: reprise.id } })).repairCost).toBe(0);
    expect(await prisma.partMovement.count()).toBe(0);
  });

  it("refuse une reprise déjà en vente, une reprise ou une pièce inconnue, une quantité invalide", async () => {
    const agent = await adminAgent();
    const part = await makePart("Batterie iPhone 13", 5);
    const listed = await tradeInRow({ listedAt: new Date() });
    expect((await usePart(agent, listed.id, part.id, 1)).status).toBe(409);
    const reprise = await tradeInRow({ price: 150_000 });
    expect((await usePart(agent, 999_999, part.id, 1)).status).toBe(404);
    expect((await usePart(agent, reprise.id, 999_999, 1)).status).toBe(404);
    expect((await usePart(agent, reprise.id, part.id, 0)).status).toBe(400);
    expect(await stockOf(part.id)).toBe(5);
  });

  it("au technicien aussi, pas au vendeur", async () => {
    const part = await makePart("Batterie iPhone 13", 5);
    const reprise = await tradeInRow({ price: 150_000 });
    const seller = (await loginAs("seller", "vendeur@test.dz")).agent;
    expect((await usePart(seller, reprise.id, part.id, 1)).status).toBe(403);
    const technician = (await loginAs("technician", "tech@test.dz")).agent;
    expect((await usePart(technician, reprise.id, part.id, 1)).status).toBe(200);
  });
});

describe("GET /admin/trade-ins", () => {
  it("dit d'où vient une reprise (la réparation R-…)", async () => {
    const agent = await adminAgent();
    const plain = await tradeInRow({ price: 150_000, linked: false });
    const free = await tradeInRow({ linked: false });
    const unlinkedFree = await tradeInRow({ linked: false });
    const repair = await prisma.repair.create({
      data: {
        dailyNumber: free.orderId,
        businessDate: new Date("2026-01-01T00:00:00Z"),
        fullName: "Karim Benali",
        phone: "0550123456",
        deviceName: "iPhone 15 Pro Max",
        issue: "Ne s'allume plus",
        underWarranty: true,
        warrantyEndsAt: new Date("2027-03-01T00:00:00Z"),
        status: "returned",
        returnedOn: new Date("2026-11-16T00:00:00Z"),
        paidAmount: 0,
        partsCost: 0,
        replacementOrderId: free.orderId,
      },
    });

    const rows = (await agent.get("/admin/trade-ins").expect(200)).body.data as { id: number; repairNumber: number | null }[];
    expect(rows.find((row) => row.id === plain.id)).toMatchObject({ repairNumber: null });
    expect(rows.find((row) => row.id === unlinkedFree.id)).toMatchObject({ repairNumber: null });
    expect(rows.find((row) => row.id === free.id)).toMatchObject({ repairNumber: repair.number });
  });
});
