import { beforeAll, describe, expect, it } from "vitest";
import { roleCanCall } from "../src/middlewares/access.js";
import { prisma } from "../src/config/db.js";
import { loginAs, resetDb } from "./helpers.js";

// Les quatre comptes de la version en ligne (16/12) : Gérant (admin), Magasin (store_manager), Commandes
// (order_manager), Technicien. Voir docs/superpowers/specs/2026-12-16-quatre-comptes-design.md.
describe("le compte Magasin", () => {
  it.each([
    ["POST", "/sales"],
    ["POST", "/exchanges"],
    ["POST", "/repairs"],
    ["GET", "/products"],
    ["GET", "/orders/12"],
    ["POST", "/orders/12/pickup"],
    ["GET", "/pickups/find"],
    ["GET", "/sales/today"],
  ])("%s %s : permis", (method, path) => {
    expect(roleCanCall("store_manager", method, path)).toBe(true);
  });

  it.each([
    ["POST", "/products"],
    ["PATCH", "/products/1"],
    ["POST", "/variants/1/arrivals"],
    ["POST", "/models/1/variants"],
    ["PATCH", "/orders/1"],
    ["DELETE", "/orders/1"],
    ["GET", "/orders"],
    ["PATCH", "/orders/1/status"],
    ["POST", "/orders/1/collect"],
    ["GET", "/deliveries/summary"],
    ["GET", "/history"],
    ["GET", "/statistics"],
    ["GET", "/stats"],
    ["GET", "/stats/overview"],
    ["POST", "/parts"],
    ["PATCH", "/parts/1"],
    ["POST", "/trade-ins/1/publish"],
    ["POST", "/trade-ins/1/dismantle"],
    ["GET", "/cost-pin"],
    ["POST", "/cost-pin/verify"],
  ])("%s %s : refusé", (method, path) => {
    expect(roleCanCall("store_manager", method, path)).toBe(false);
  });
});

describe("le compte Technicien", () => {
  it.each([
    ["GET", "/repairs"],
    ["POST", "/repairs"],
    ["PATCH", "/repairs/1/parts/2"],
    ["GET", "/parts"],
    ["GET", "/part-categories"],
    ["GET", "/trade-ins"],
    ["PATCH", "/trade-ins/1"],
    ["POST", "/trade-ins/1/parts"],
  ])("%s %s : permis", (method, path) => {
    expect(roleCanCall("technician", method, path)).toBe(true);
  });

  it.each([
    ["POST", "/parts"],
    ["PATCH", "/parts/1"],
    ["POST", "/parts/1/arrivals"],
    ["DELETE", "/parts/1"],
    ["GET", "/parts/1/movements"],
    ["POST", "/trade-ins/1/dismantle"],
    ["POST", "/trade-ins/1/publish"],
    ["GET", "/orders"],
    ["GET", "/orders/1"],
    ["GET", "/products"],
    ["GET", "/variants"],
    ["GET", "/catalog"],
  ])("%s %s : refusé", (method, path) => {
    expect(roleCanCall("technician", method, path)).toBe(false);
  });
});

describe("ce que le Magasin peut relire", () => {
  beforeAll(resetDb);

  it("la liste des ventes du jour, sans total ni bénéfice", async () => {
    const { agent } = await loginAs("store_manager", "magasin@test.dz");
    const response = await agent.get("/admin/sales/today").expect(200);
    expect(Object.keys(response.body.data).sort()).toEqual(["date", "orders", "repairs"]);
  });

  it("une livraison reste fermée, par sa fiche comme par sa facture", async () => {
    const order = await prisma.order.create({
      data: { fullName: "Karim Benali", phone: "0550123456", type: "delivery", status: "pending", wilaya: "Alger", commune: "Hydra", address: "1 rue des Oliviers", dailyNumber: 1, businessDate: new Date("2026-11-18"), subtotal: 1000, shippingFee: 0, total: 1000 },
    });
    const { agent } = await loginAs("store_manager", "magasin3@test.dz");
    await agent.get(`/admin/orders/${order.id}`).expect(403);
    await agent.post(`/admin/orders/${order.id}/invoice`).expect(403);
  });

  it("une réservation introuvable : 404", async () => {
    const { agent } = await loginAs("store_manager", "magasin2@test.dz");
    await agent.get("/admin/pickups/find").query({ number: "999999" }).expect(404);
  });
});
