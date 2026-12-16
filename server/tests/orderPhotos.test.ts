import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/config/db.js";
import { createCatalog, customer, loginAs, previewThenOrder, resetDb } from "./helpers.js";

const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("une photo de l'appareil")]);
const phone = customer.phone;

beforeEach(resetDb);

async function ordered() {
  await createCatalog();
  const response = await previewThenOrder([{ reference: "IP-R-DEAL", quantity: 1 }]);
  expect(response.status).toBe(201);
  const order = await prisma.order.findFirstOrThrow({ select: { id: true, number: true } });
  const { agent } = await loginAs("order_manager", "commandes@test.dz");
  return { order, agent };
}

type Agent = Awaited<ReturnType<typeof loginAs>>["agent"];
const add = (agent: Agent, id: number, file = jpeg) => agent.post(`/admin/orders/${id}/photos`).attach("image", file, { filename: "p.jpg", contentType: "image/jpeg" });
const seen = (number: number, tel = phone) => request(app).post("/orders/track/photos").send({ number, phone: tel });

describe("les photos d'une commande", () => {
  it("le magasin les ajoute, le client les voit avec son numéro et son téléphone seulement", async () => {
    const { order, agent } = await ordered();
    await add(agent, order.id).expect(201);
    const photos = await seen(order.number);
    expect(photos.status).toBe(200);
    expect(Buffer.from(photos.body.data[0].data, "base64").equals(jpeg)).toBe(true);
    const tracked = await request(app).post("/orders/track").send({ number: order.number, phone });
    expect(tracked.body.data.photos).toEqual([{ id: photos.body.data[0].id }]);
    expect((await seen(order.number, "0555000000")).status).toBe(404);
  });

  it("quatre au maximum, une vraie image, et on peut en retirer une", async () => {
    const { order, agent } = await ordered();
    expect((await add(agent, order.id, Buffer.from("du texte qui n'est pas une image"))).status).toBe(400);
    for (let index = 0; index < 4; index += 1) await add(agent, order.id).expect(201);
    expect((await add(agent, order.id)).status).toBe(409);
    const [first] = (await agent.get(`/admin/orders/${order.id}/photos`)).body.data;
    await agent.delete(`/admin/orders/${order.id}/photos/${first.id}`).expect(200);
    expect(await prisma.orderPhoto.count()).toBe(3);
  });

  it("elles s'effacent dès que la commande est confirmée, et on n'en ajoute plus", async () => {
    const { order, agent } = await ordered();
    await add(agent, order.id).expect(201);
    await agent.patch(`/admin/orders/${order.id}/status`).send({ status: "confirmed" }).expect(200);
    expect(await prisma.orderPhoto.count()).toBe(0);
    expect((await add(agent, order.id)).status).toBe(409);
  });

  it("ni le Magasin ni le technicien n'en ajoutent", async () => {
    const { order } = await ordered();
    for (const role of ["store_manager", "technician"] as const) {
      const { agent } = await loginAs(role, `${role}@test.dz`);
      expect((await add(agent, order.id)).status, role).toBe(403);
    }
  });
});
