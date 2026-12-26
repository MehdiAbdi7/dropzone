import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/config/db.js";
import { createUser, loginAs, resetDb } from "./helpers.js";

// Les commandes d'un client dans la page Clients (26/12) : celles de son compte, plus celles passées sans compte avec son numéro.
beforeEach(async () => {
  await resetDb();
});

const order = (data: { userId?: number; phone: string; status?: "pending" | "delivered" | "picked_up" | "reserved"; type?: "delivery" | "pickup" | "in_store" | "exchange"; total: number }) =>
  prisma.order.create({
    data: {
      fullName: "Amine Test",
      dailyNumber: data.total,
      businessDate: new Date(),
      subtotal: data.total,
      shippingFee: 0,
      // La base exige une adresse pour une livraison et un créneau (ou une avance illimitée) pour une réservation.
      wilaya: "Alger",
      commune: "Kouba",
      address: "Rue Saint Charles",
      ...(data.type === "pickup" ? { pickupDate: new Date(), pickupTime: "12:00", reservedUntil: new Date() } : {}),
      ...data,
    },
  });

describe("les commandes d'un client", () => {
  it("montre les siennes et celles sans compte du même numéro, pas celles d'un autre compte", async () => {
    const amine = await createUser("customer", "amine@test.dz");
    const other = await createUser("customer", "autre@test.dz");
    await prisma.user.updateMany({ data: { phone: "0555123456" } });
    await order({ userId: amine.id, phone: "0555123456", status: "delivered", total: 1000 });
    await order({ phone: "0555123456", total: 2000 });
    await order({ userId: other.id, phone: "0555123456", total: 3000 });
    await order({ phone: "0666000000", total: 4000 });

    const { agent } = await loginAs("admin");
    const { body } = await agent.get(`/admin/customers/${amine.id}/orders`).expect(200);
    expect(body.data.orders.map((o: { total: number; withoutAccount: boolean }) => [o.total, o.withoutAccount])).toEqual([
      [2000, true],
      [1000, false],
    ]);
    expect(body.data.bought).toEqual({ count: 1, total: 1000 });
  });

  it("reprend les ventes, réservations, livraisons et échanges du comptoir faits avec son numéro", async () => {
    const amine = await createUser("customer", "amine@test.dz");
    await order({ phone: "0555123456", type: "in_store", status: "picked_up", total: 100 });
    await order({ phone: "0555123456", type: "pickup", status: "reserved", total: 200 });
    await order({ phone: "0555123456", type: "delivery", total: 300 });
    await order({ phone: "0555123456", type: "exchange", status: "picked_up", total: 400 });

    const { agent } = await loginAs("admin");
    const { body } = await agent.get(`/admin/customers/${amine.id}/orders`).expect(200);
    expect(body.data.orders.map((o: { type: string }) => o.type).sort()).toEqual(["delivery", "exchange", "in_store", "pickup"]);
    expect(body.data.bought).toEqual({ count: 2, total: 500 });
  });

  it("répond 404 pour un compte du personnel", async () => {
    const { agent, user } = await loginAs("admin");
    await agent.get(`/admin/customers/${user.id}/orders`).expect(404);
  });
});

describe("la liste des clients", () => {
  it("montre aussi ceux du comptoir, un par numéro, retrouvés par numéro de commande", async () => {
    const amine = await createUser("customer", "amine@test.dz");
    await prisma.user.update({ where: { id: amine.id }, data: { phone: "0555123456" } });
    await order({ phone: "0555123456", type: "in_store", status: "picked_up", total: 100 });
    await order({ phone: "0666000000", type: "in_store", status: "picked_up", total: 200 });
    const last = await order({ phone: "0666000000", type: "exchange", status: "picked_up", total: 300 });

    const { agent } = await loginAs("admin");
    const all = await agent.get("/admin/customers").expect(200);
    expect(all.body.pagination.total).toBe(2);
    const found = await agent.get(`/admin/customers?q=${last.reference}`).expect(200);
    expect(found.body.data).toMatchObject([{ id: -last.id, firstName: "Amine Test", withoutAccount: true, _count: { orders: 2 } }]);
    const orders = await agent.get(`/admin/customers/${-last.id}/orders`).expect(200);
    expect(orders.body.data.orders.map((o: { total: number }) => o.total).sort()).toEqual([200, 300]);
  });
});

describe("supprimer un client", () => {
  it("efface le compte et ses commandes, et le Magasin ne peut pas", async () => {
    const amine = await createUser("customer", "amine@test.dz");
    await prisma.user.update({ where: { id: amine.id }, data: { phone: "0555123456" } });
    await order({ userId: amine.id, phone: "0555123456", total: 1000 });
    await order({ phone: "0555123456", total: 2000 });
    await order({ phone: "0666000000", total: 3000 });

    const store = await loginAs("store_manager", "magasin@test.dz");
    await store.agent.delete(`/admin/customers/${amine.id}`).expect(403);
    const { agent } = await loginAs("admin");
    const { body } = await agent.delete(`/admin/customers/${amine.id}`).expect(200);
    expect(body.data).toEqual({ orders: 2 });
    expect(await prisma.user.count({ where: { id: amine.id } })).toBe(0);
    expect(await prisma.order.count()).toBe(1);
  });
});
