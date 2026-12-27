import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/config/db.js";
import { createCatalog, loginAs, previewThenOrder, resetDb } from "./helpers.js";

// La pause des commandes en ligne (09/12) : quand la connexion du magasin tombe, on arrête les commandes du site pour
// qu'un appareil ne soit pas vendu deux fois pendant que le comptoir note ses ventes. Seules les commandes du site
// s'arrêtent : le catalogue, la caisse et les commandes saisies par téléphone continuent.
const setPause = (paused: boolean) => prisma.storeSettings.update({ where: { id: 1 }, data: { onlineOrdersPaused: paused } });

beforeEach(async () => {
  await resetDb();
  // Les réglages du magasin survivent à resetDb : la pause repart éteinte à chaque test.
  await setPause(false);
  await createCatalog();
});

afterEach(async () => {
  await setPause(false);
});

describe("Pause des commandes en ligne", () => {
  it("par défaut, les commandes en ligne sont ouvertes", async () => {
    const status = await request(app).get("/store/online-orders");
    expect(status.status).toBe(200);
    expect(status.body.data).toEqual({ paused: false });
    expect((await previewThenOrder([{ reference: "IP-NEW-256", quantity: 1 }], { fulfillment: "delivery" })).status).not.toBe(503);
  });

  it("le Gérant met le site en pause, et la remet ; un employé ne peut pas", async () => {
    const { agent } = await loginAs("admin", "pause-patron@test.dz");
    const { agent: seller } = await loginAs("store_manager", "pause-vendeur@test.dz");
    expect((await seller.put("/admin/store/online-orders").send({ paused: true })).status).toBe(403);
    const paused = await agent.put("/admin/store/online-orders").send({ paused: true });
    expect(paused.status).toBe(200);
    expect(paused.body.data).toEqual({ paused: true });
    expect((await request(app).get("/store/online-orders")).body.data).toEqual({ paused: true });

    const resumed = await agent.put("/admin/store/online-orders").send({ paused: false });
    expect(resumed.body.data).toEqual({ paused: false });
  });

  it("un client ne peut pas toucher à la pause", async () => {
    const { agent } = await loginAs("customer", "pause-client@test.dz");
    expect((await agent.put("/admin/store/online-orders").send({ paused: true })).status).toBe(403);
    expect((await request(app).put("/admin/store/online-orders").send({ paused: true })).status).toBe(401);
    expect((await request(app).get("/store/online-orders")).body.data).toEqual({ paused: false });
  });

  it("refuse une valeur qui n'est pas vrai ou faux", async () => {
    const { agent } = await loginAs("admin", "pause-valeur@test.dz");
    expect((await agent.put("/admin/store/online-orders").send({ paused: "oui" })).status).toBe(400);
    expect((await agent.put("/admin/store/online-orders").send({})).status).toBe(400);
  });

  it("en pause, le serveur refuse la commande et le stock ne bouge pas", async () => {
    const stockOf = async () => (await prisma.productVariant.findUniqueOrThrow({ where: { reference: "IP-NEW-256" } })).stock;
    const before = await stockOf();
    const preview = await request(app).post("/orders/preview").send({ items: [{ reference: "IP-NEW-256", quantity: 1 }] });
    await setPause(true);

    const blocked = await previewThenOrder([{ reference: "IP-NEW-256", quantity: 1 }], { fulfillment: "delivery" });
    expect(blocked.status).toBe(503);
    expect(blocked.body.error.message).toMatch(/suspendues/i);
    expect(await stockOf()).toBe(before);
    expect(await prisma.order.count()).toBe(0);
    // L'aperçu du panier reste ouvert : le client voit toujours ses prix.
    expect(preview.status).toBe(200);
  });

  it("en pause, la vente au comptoir continue", async () => {
    await setPause(true);
    // Une vente s'encaisse dans la caisse du jour : l'admin l'ouvre d'abord (comme les autres tests de vente).
    const { agent } = await loginAs("admin", "pause-comptoir@test.dz");
    await agent.post("/admin/cash/open").send({ openingFloat: 10_000 }).expect(201);
    await agent
      .post("/admin/sales")
      .send({ fullName: "Amine Test", phone: "0555 12 34 56", method: "cash", lines: [{ reference: "IP-NEW-256", quantity: 1 }] })
      .expect(201);
  });

  it("une fois la pause levée, la commande passe", async () => {
    await setPause(true);
    expect((await previewThenOrder([{ reference: "IP-NEW-256", quantity: 1 }], { fulfillment: "delivery" })).status).toBe(503);
    await setPause(false);
    expect((await previewThenOrder([{ reference: "IP-NEW-256", quantity: 1 }], { fulfillment: "delivery" })).status).toBe(201);
  });
});
