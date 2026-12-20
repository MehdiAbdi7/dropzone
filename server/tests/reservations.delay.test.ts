import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/config/db.js";
import { releaseExpiredReservations } from "../src/modules/orders/reservations.js";
import { createCatalog, loginAs, previewThenOrder, resetDb } from "./helpers.js";

// Le délai d'un jour (20/12) : une fois les numéros envoyés, le client a 24 h pour envoyer son reçu, sinon l'appareil
// revient en vente. Un reçu envoyé à temps arrête le délai ; refusé, le délai repart.
const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("une photo de recu")]);
const at = (algiers: string) => new Date(`${algiers}+01:00`);
const settings = (reservationAdvance: number, ccpNumber: string) =>
  prisma.storeSettings.update({ where: { id: 1 }, data: { reservationAdvance, ccpNumber, baridiNumber: "" } });

beforeEach(async () => {
  await resetDb();
  await createCatalog();
  await settings(3_000, "0012345678 90");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(at("2026-12-20T10:00"));
});
afterEach(async () => {
  vi.useRealTimers();
  await settings(0, "");
});

async function shared() {
  const created = await previewThenOrder([{ reference: "IP-NEW-256", quantity: 1 }], { fulfillment: "pickup" });
  const order = await prisma.order.findUniqueOrThrow({ where: { number: created.body.data.number } });
  const { agent } = await loginAs("order_manager", "resp@test.dz");
  await agent.post(`/admin/orders/${order.id}/baridi-number`).send({}).expect(200);
  return { order, agent };
}
const reload = (id: number) => prisma.order.findUniqueOrThrow({ where: { id } });
const send = (number: number, phone: string) =>
  request(app).post("/orders/receipt").field("number", String(number)).field("phone", phone).attach("image", jpeg, { filename: "recu.jpg", contentType: "image/jpeg" });

describe("Le délai d'un jour pour verser l'avance", () => {
  it("ne court pas tant que le magasin n'a pas envoyé les numéros", async () => {
    await previewThenOrder([{ reference: "IP-NEW-256", quantity: 1 }], { fulfillment: "pickup" });
    expect(await releaseExpiredReservations(at("2027-01-20T10:00"))).toBe(0);
  });

  it("sans reçu au bout de 24 h, la réservation expire et le client le lit", async () => {
    const { order } = await shared();
    const tracked = await request(app).post("/orders/track").send({ number: order.number, phone: order.phone });
    expect(tracked.body.data.reservedUntil).toBe(at("2026-12-21T10:00").toISOString());
    expect(await releaseExpiredReservations(at("2026-12-21T09:59"))).toBe(0);
    expect(await releaseExpiredReservations(at("2026-12-21T10:00"))).toBe(1);
    expect((await reload(order.id)).status).toBe("expired");
  });

  it("un reçu envoyé à temps arrête le délai ; refusé, le client a de nouveau 24 h", async () => {
    const { order, agent } = await shared();
    expect((await send(order.number, order.phone)).status).toBe(201);
    expect((await reload(order.id)).reservedUntil).toBeNull();
    vi.setSystemTime(at("2026-12-20T18:00"));
    await agent.post(`/admin/orders/${order.id}/receipt/refuse`).send({ reason: "Photo illisible" }).expect(200);
    expect((await reload(order.id)).reservedUntil).toEqual(at("2026-12-21T18:00"));
  });

  it("une avance reçue arrête le délai, même sans reçu envoyé", async () => {
    const { order, agent } = await shared();
    await agent.post(`/admin/orders/${order.id}/advance-received`).send({ method: "ccp" }).expect(200);
    expect((await reload(order.id)).reservedUntil).toBeNull();
  });
});
