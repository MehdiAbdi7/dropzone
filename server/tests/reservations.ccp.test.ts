import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/config/db.js";
import { createCatalog, loginAs, previewThenOrder, resetDb } from "./helpers.js";

// La réservation avec avance obligatoire (20/12) : BaridiMob ou CCP, photos effacées à la validation.
const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("une photo de recu")]);
const settings = (reservationAdvance: number, baridiNumber = "", ccpNumber = "") =>
  prisma.storeSettings.update({ where: { id: 1 }, data: { reservationAdvance, baridiNumber, ccpNumber } });
const reserve = () => previewThenOrder([{ reference: "IP-NEW-256", quantity: 1 }], { fulfillment: "pickup" });

beforeEach(async () => {
  await resetDb();
  await settings(0);
  await createCatalog();
});
afterEach(async () => {
  await settings(0);
});

async function ordered() {
  await settings(3_000, "", "0012345678 90");
  const created = await reserve();
  expect(created.status).toBe(201);
  const order = await prisma.order.findUniqueOrThrow({ where: { number: created.body.data.number } });
  const { agent } = await loginAs("order_manager", "resp@test.dz");
  return { order, agent };
}

describe("La réservation avec avance", () => {
  it("demande l'avance sans que le client ait à la choisir, sans jour ni fin de réservation", async () => {
    const { order } = await ordered();
    expect(order).toMatchObject({ reservationMode: "unlimited", advanceAmount: 3_000, pickupDate: null, reservedUntil: null });
  });

  it("ne demande jamais plus que le total", async () => {
    await settings(100_000_000, "0079");
    const created = await reserve();
    expect(created.body.data.advanceAmount).toBe(created.body.data.total);
  });

  it("est refusée tant que l'avance ou les numéros ne sont pas réglés", async () => {
    expect((await reserve()).status).toBe(400);
    await settings(3_000);
    expect((await reserve()).status).toBe(400);
  });

  it("envoie le CCP au client, puis enregistre le versement en CCP et efface les photos", async () => {
    const { order, agent } = await ordered();
    await agent.post(`/admin/orders/${order.id}/photos`).attach("image", jpeg, { filename: "p.jpg", contentType: "image/jpeg" }).expect(201);
    await agent.post(`/admin/orders/${order.id}/baridi-number`).send({}).expect(200);
    const tracked = await request(app).post("/orders/track").send({ number: order.number, phone: order.phone });
    expect(tracked.body.data).toMatchObject({ baridiNumber: null, ccpNumber: "0012345678 90" });

    await agent.post(`/admin/orders/${order.id}/advance-received`).send({ method: "cash" }).expect(400);
    await agent.post(`/admin/orders/${order.id}/advance-received`).send({ method: "ccp" }).expect(200);
    const movements = await prisma.moneyMovement.findMany({ where: { orderId: order.id } });
    expect(movements).toMatchObject([{ amount: 3_000, method: "ccp" }]);
    expect(await prisma.orderPhoto.count({ where: { orderId: order.id } })).toBe(0);
    await agent.post(`/admin/orders/${order.id}/photos`).attach("image", jpeg, { filename: "p.jpg", contentType: "image/jpeg" }).expect(409);
  });

  it("laisse changer l'avance d'une commande tant qu'elle n'est pas reçue, sans dépasser le total", async () => {
    const { order, agent } = await ordered();
    const change = (amount: number) => agent.post(`/admin/orders/${order.id}/advance`).send({ amount });
    await change(order.total + 1).expect(400);
    await change(0).expect(400);
    await change(5_000).expect(200);
    await agent.post(`/admin/orders/${order.id}/baridi-number`).send({}).expect(200);
    await agent.post(`/admin/orders/${order.id}/advance-received`).send({ method: "ccp" }).expect(200);
    await change(7_000).expect(409);
    expect(await prisma.moneyMovement.findMany({ where: { orderId: order.id } })).toMatchObject([{ amount: 5_000 }]);
  });
});
