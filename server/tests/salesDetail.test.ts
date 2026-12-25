import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/config/db.js";
import { loginAs, resetDb } from "./helpers.js";

// Le détail des articles vendus, pour l'Excel des ventes (25/12).
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const PERIOD = "/admin/statistics/sales?from=2026-12-01&to=2026-12-31";

beforeEach(resetDb);

async function sell(paidOn: string, item: { name: string; reference: string; productId?: number }) {
  const order = await prisma.order.create({
    data: {
      fullName: "Karim B.",
      phone: "0555123456",
      type: "in_store",
      status: "picked_up",
      dailyNumber: 1,
      businessDate: day(paidOn),
      subtotal: 90_000,
      shippingFee: 0,
      total: 90_000,
      items: { create: { ...item, options: { Stockage: "128 Go" }, condition: "refurbished", quantity: 1, unitPrice: 90_000, listPrice: 95_000, unitCost: 70_000 } },
    },
  });
  await prisma.moneyMovement.create({ data: { orderId: order.id, orderType: "in_store", kind: "sale", method: "cash", amount: 90_000, businessDate: day(paidOn) } });
  return order;
}

async function phone() {
  const category = await prisma.category.create({ data: { name: "Smartphones", slug: "smartphones", kind: "phone" } });
  const brand = await prisma.brand.create({ data: { categoryId: category.id, name: "iPhone", slug: "iphone" } });
  return prisma.product.create({
    data: {
      name: "iPhone 15",
      slug: "iphone-15",
      description: "x",
      categoryId: category.id,
      brandId: brand.id,
      specs: { Écran: "6,1 pouces" },
      variants: { create: { reference: "SMART0001", price: 95_000, stock: 0, condition: "refurbished", grade: 9, batteryHealth: 88, defects: ["Rayure légère"], serialNumber: "356789012345678", warrantyMonths: 6 } },
    },
  });
}

describe("GET /admin/statistics/sales", () => {
  it("donne chaque article vendu avec sa fiche, ses prix et son prix d'achat", async () => {
    const product = await phone();
    const order = await sell("2026-12-10", { name: "iPhone 15", reference: "SMART0001", productId: product.id });
    const { agent } = await loginAs("admin");
    const res = await agent.get(PERIOD);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({
      orderId: order.id,
      quantity: 1,
      unitPrice: 90_000,
      listPrice: 95_000,
      unitCost: 70_000,
      product: { category: { name: "Smartphones" }, brand: { name: "iPhone" }, specs: { Écran: "6,1 pouces" } },
      variant: { grade: 9, batteryHealth: 88, defects: ["Rayure légère"], serialNumber: "356789012345678" },
    });
  });

  it("garde une vente dont le produit a été supprimé, sans fiche", async () => {
    await sell("2026-12-10", { name: "Ancien", reference: "DISPARU" });
    const { agent } = await loginAs("admin");
    expect((await agent.get(PERIOD)).body.data).toMatchObject([{ name: "Ancien", options: { Stockage: "128 Go" }, product: null, variant: null }]);
  });

  it("ignore une vente payée hors de la période", async () => {
    await sell("2026-11-30", { name: "Avant", reference: "AVANT" });
    const { agent } = await loginAs("admin");
    expect((await agent.get(PERIOD)).body.data).toEqual([]);
  });

  it("est réservé au Gérant", async () => {
    const { agent } = await loginAs("store_manager");
    expect((await agent.get(PERIOD)).status).toBe(403);
  });
});
