import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/config/db.js";
import type { OrderStatus, OrderType } from "../src/generated/prisma/client.js";
import { loginAs, resetDb } from "./helpers.js";

// La page Statistiques (16/12) : ce qui se vend, et les compteurs que l'Historique ne donne pas.
const at = (algiers: string) => new Date(`${algiers}+01:00`);
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

beforeEach(async () => {
  await resetDb();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(at("2026-11-20T10:00"));
});

afterEach(() => {
  vi.useRealTimers();
});

let counter = 0;
type Line = { options?: Record<string, string>; name: string; quantity?: number; unitPrice: number; unitCost?: number | null; isGift?: boolean; productId?: number };
async function makeOrder(type: OrderType, status: OrderStatus, date: string, lines: Line[]) {
  counter += 1;
  const total = lines.reduce((sum, line) => sum + line.unitPrice * (line.quantity ?? 1), 0);
  return prisma.order.create({
    data: {
      fullName: `Client ${counter}`,
      phone: "0555123456",
      type,
      status,
      ...(type === "delivery" ? { wilaya: "16 - Alger", commune: "Kouba", address: "Rue 1" } : {}),
      ...(type === "pickup" ? { pickupDate: day(date), pickupTime: "15:00", reservedUntil: at(`${date}T23:59`) } : {}),
      dailyNumber: counter,
      businessDate: day(date),
      createdAt: at(`${date}T10:00`),
      subtotal: total,
      shippingFee: 0,
      total,
      items: { create: lines.map((line, index) => ({ reference: `REF-${counter}-${index}`, quantity: 1, unitCost: null, ...line })) },
    },
  });
}

async function statistics(query = "from=2026-11-01&to=2026-11-30") {
  const { agent } = await loginAs("admin", `admin${Math.random()}@test.dz`);
  return agent.get(`/admin/statistics?${query}`);
}

describe("GET /admin/statistics", () => {
  it("additionne les lignes vendues, avec leur catégorie et leur marque", async () => {
    const category = await prisma.category.create({ data: { name: "Smartphones", slug: "smartphones", kind: "phone" } });
    const brand = await prisma.brand.create({ data: { categoryId: category.id, name: "iPhone", slug: "iphone" } });
    const product = await prisma.product.create({
      data: { name: "iPhone 15", slug: "iphone-15", description: "x", categoryId: category.id, brandId: brand.id },
    });
    const line = { name: "iPhone 15", productId: product.id, unitPrice: 100_000 };
    const first = await makeOrder("in_store", "picked_up", "2026-11-10", [{ ...line, unitCost: 80_000 }]);
    const second = await makeOrder("in_store", "picked_up", "2026-11-11", [{ ...line, quantity: 2 }]);

    const res = await statistics();
    expect(res.status).toBe(200);
    expect(res.body.data.lines).toHaveLength(1);
    expect(res.body.data.lines[0]).toMatchObject({
      category: "Smartphones",
      brand: "iPhone",
      series: null,
      model: null,
      name: "iPhone 15",
      condition: "new",
      units: 3,
      revenue: 300_000,
      profit: 20_000,
      unknownCostUnits: 2,
    });
    expect(res.body.data.lines[0].orderIds.sort()).toEqual([first.id, second.id].sort());
  });

  it("ignore les cadeaux, les annulées, les réservations pas payées et les ventes hors période", async () => {
    await makeOrder("in_store", "picked_up", "2026-11-10", [{ name: "Vendu", unitPrice: 500 }, { name: "Cadeau", unitPrice: 0, isGift: true }]);
    await makeOrder("in_store", "cancelled", "2026-11-10", [{ name: "Annulé", unitPrice: 500 }]);
    await makeOrder("pickup", "reserved", "2026-11-10", [{ name: "Réservé", unitPrice: 500 }]);
    await makeOrder("in_store", "picked_up", "2026-10-31", [{ name: "Avant", unitPrice: 500 }]);

    const res = await statistics();
    expect(res.body.data.lines.map((line: { name: string }) => line.name)).toEqual(["Vendu"]);
  });

  it("compte les livraisons et réservations qui n'ont pas abouti, à la date de la commande", async () => {
    await makeOrder("delivery", "cancelled", "2026-11-05", [{ name: "A", unitPrice: 1 }]);
    await makeOrder("delivery", "pending", "2026-11-05", [{ name: "B", unitPrice: 1 }]);
    await makeOrder("pickup", "expired", "2026-11-05", [{ name: "C", unitPrice: 1 }]);
    await makeOrder("delivery", "cancelled", "2026-10-05", [{ name: "D", unitPrice: 1 }]);

    const res = await statistics();
    expect(res.body.data.delivery).toEqual({ pending: 1, cancelled: 1, lost: 0, toConfirm: 1, preparing: 0, shipped: 0, delivered: 0 });
    expect(res.body.data.pickup).toEqual({ pending: 0, cancelled: 0, lost: 1 });
    expect(res.body.data.repairsReceived).toBe(0);
    expect(res.body.data.tradeIns).toEqual({ count: 0, total: 0 });
  });

  it("range chaque livraison à son étape", async () => {
    for (const [status, times] of [["pending", 1], ["confirmed", 2], ["shipped", 3], ["delivered", 4], ["collected", 1]] as const) {
      for (let i = 0; i < times; i += 1) await makeOrder("delivery", status, "2026-11-05", [{ name: "A", unitPrice: 1 }]);
    }

    const res = await statistics();
    expect(res.body.data.delivery).toEqual({ pending: 10, cancelled: 0, lost: 0, toConfirm: 1, preparing: 2, shipped: 3, delivered: 4 });
  });

  it("sépare les variantes et suit l'onglet de canal", async () => {
    await makeOrder("in_store", "picked_up", "2026-11-10", [{ name: "iPhone 15", unitPrice: 100, options: { Stockage: "128 Go" } }]);
    await makeOrder("in_store", "picked_up", "2026-11-10", [{ name: "iPhone 15", unitPrice: 120, options: { Stockage: "256 Go" } }]);

    const all = await statistics();
    expect(all.body.data.lines.map((line: { options: { Stockage: string } }) => line.options.Stockage).sort()).toEqual(["128 Go", "256 Go"]);
    expect((await statistics("from=2026-11-01&to=2026-11-30&type=delivery")).body.data.lines).toEqual([]);
    expect((await statistics("from=2026-11-01&to=2026-11-30&type=in_store")).body.data.lines).toHaveLength(2);
  });

  it("est ouverte au Gérant seul, et refuse une période à l'envers", async () => {
    for (const role of ["technician", "store_manager", "order_manager"] as const) {
      const { agent } = await loginAs(role, `${role}@test.dz`);
      expect((await agent.get("/admin/statistics?from=2026-11-01&to=2026-11-30")).status, role).toBe(403);
    }
    expect((await statistics("from=2026-11-30&to=2026-11-01")).status).toBe(400);
  });

});
