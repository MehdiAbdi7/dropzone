import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/config/db.js";
import { readReference } from "../src/utils/reference.js";
import { createCatalog, loginAs, resetDb } from "./helpers.js";

// Les ventes faites sans réseau (09/12) : le téléphone numérote lui-même ses ventes pendant la coupure (« 091226-H1-03 »)
// et les envoie au retour du réseau, par les mêmes routes qu'en ligne, avec un bloc `offline`. Le serveur rejoue ses règles
// (stock, caisse, prix) et garde le numéro du téléphone ; un renvoi ne crée jamais deux fois la même vente.
const at = (algiers: string) => new Date(`${algiers}+01:00`);
const stockOf = async (reference: string) => (await prisma.productVariant.findUniqueOrThrow({ where: { reference } })).stock;

let catalog: Awaited<ReturnType<typeof createCatalog>>;
let admin: Awaited<ReturnType<typeof loginAs>>;

beforeEach(async () => {
  await resetDb();
  catalog = await createCatalog();
  await prisma.productVariant.update({ where: { reference: "IP-NEW-256" }, data: { purchasePrice: 200_000 } });
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(at("2026-12-09T15:00"));
  admin = await loginAs("admin", "hors-ligne@test.dz");
  await admin.agent.post("/admin/cash/open").send({ openingFloat: 10_000 }).expect(201);
});

afterEach(() => {
  vi.useRealTimers();
});

// Un téléphone enregistré : son numéro vient du serveur.
const newDevice = async () => (await admin.agent.post("/admin/devices").expect(201)).body.data.number as number;

// Le bloc que le téléphone ajoute à l'opération. La vente a eu lieu à 14h12, le réseau revient à 15h.
const offline = (device: number, seq: number, over: Record<string, unknown> = {}) => ({
  clientId: randomUUID(),
  device,
  seq,
  soldAt: "2026-12-09T14:12:00+01:00",
  ...over,
});

const sale = (block: unknown) => ({
  fullName: "Amine Test",
  phone: "0555 12 34 56",
  method: "cash",
  lines: [{ reference: "IP-NEW-256", quantity: 1 }],
  offline: block,
});

describe("POST /admin/devices", () => {
  it("donne un numéro à chaque téléphone : 1, puis 2", async () => {
    expect(await newDevice()).toBe(1);
    expect(await newDevice()).toBe(2);
  });

  it("est fermé à un client et à un visiteur", async () => {
    const customer = await loginAs("customer", "client-hl@test.dz");
    expect((await customer.agent.post("/admin/devices")).status).toBe(403);
    expect((await request(app).post("/admin/devices")).status).toBe(401);
  });
});

describe("vente au comptoir faite hors ligne", () => {
  it("garde le numéro du téléphone, l'heure de la vente, et ne touche pas au compteur du serveur", async () => {
    const device = await newDevice();
    const before = await stockOf("IP-NEW-256");
    const response = await admin.agent.post("/admin/sales").send(sale(offline(device, 3)));
    expect(response.status).toBe(201);
    expect(response.body.data.reference).toBe("091226-H1-03");

    const order = await prisma.order.findFirstOrThrow();
    expect(order).toMatchObject({ dailyNumber: 10_003, reference: "091226-H1-03", type: "in_store", status: "picked_up" });
    expect(order.createdAt.toISOString()).toBe(at("2026-12-09T14:12").toISOString());
    expect(order.offlineSyncedAt).not.toBeNull();
    expect(order.clientId).not.toBeNull();
    expect(await stockOf("IP-NEW-256")).toBe(before - 1);

    // L'argent est daté du jour de la vente, et la commande suivante faite en ligne reprend le compteur à 1.
    const movement = await prisma.moneyMovement.findFirstOrThrow({ where: { orderId: order.id } });
    expect(movement.amount).toBe(order.total);
    const online = await admin.agent.post("/admin/sales").send({ ...sale(undefined), offline: undefined });
    expect(online.body.data.reference).toBe("091226-01");
  });

  it("un renvoi de la même opération ne crée rien de plus", async () => {
    const device = await newDevice();
    const block = offline(device, 1);
    expect((await admin.agent.post("/admin/sales").send(sale(block))).status).toBe(201);
    const stockAfterFirst = await stockOf("IP-NEW-256");

    const again = await admin.agent.post("/admin/sales").send(sale(block));
    expect(again.status).toBe(200);
    expect(again.body.data).toMatchObject({ reference: "091226-H1-01", replayed: true });
    expect(await prisma.order.count()).toBe(1);
    expect(await stockOf("IP-NEW-256")).toBe(stockAfterFirst);
  });

  it("une première tentative en ligne dont la réponse s'est perdue ne se crée pas deux fois au renvoi", async () => {
    const device = await newDevice();
    const clientId = randomUUID();
    const soldAt = "2026-12-09T14:12:00+01:00";
    // Première tentative faite avec du réseau : numéro normal du serveur, identifiant gardé, pas de marque « hors ligne ».
    const first = await admin.agent.post("/admin/sales").send(sale({ clientId, soldAt }));
    expect(first.status).toBe(201);
    expect(first.body.data.reference).toBe("091226-01");
    const stored = await prisma.order.findFirstOrThrow();
    expect(stored.clientId).toBe(clientId);
    expect(stored.offlineSyncedAt).toBeNull();
    const stockAfterFirst = await stockOf("IP-NEW-256");

    // La réponse n'est jamais arrivée : le téléphone met la vente en file avec un numéro H et la renvoie.
    const again = await admin.agent.post("/admin/sales").send(sale({ clientId, soldAt, device, seq: 1 }));
    expect(again.status).toBe(200);
    expect(again.body.data).toMatchObject({ reference: "091226-01", replayed: true });
    expect(await prisma.order.count()).toBe(1);
    expect(await stockOf("IP-NEW-256")).toBe(stockAfterFirst);
  });

  it("refuse un numéro de téléphone sans numéro de vente", async () => {
    const device = await newDevice();
    const response = await admin.agent.post("/admin/sales").send(sale({ clientId: randomUUID(), soldAt: "2026-12-09T14:12:00+01:00", device }));
    expect(response.status).toBe(400);
  });

  it("deux téléphones ne se croisent jamais, même avec le même numéro de vente", async () => {
    const first = await newDevice();
    const second = await newDevice();
    const a = await admin.agent.post("/admin/sales").send(sale(offline(first, 1)));
    const b = await admin.agent.post("/admin/sales").send(sale(offline(second, 1)));
    expect([a.body.data.reference, b.body.data.reference]).toEqual(["091226-H1-01", "091226-H2-01"]);
  });

  it("refuse le même numéro de vente envoyé sous un autre identifiant", async () => {
    const device = await newDevice();
    await admin.agent.post("/admin/sales").send(sale(offline(device, 1))).expect(201);
    const clash = await admin.agent.post("/admin/sales").send(sale(offline(device, 1)));
    expect(clash.status).toBe(409);
    expect(await prisma.order.count()).toBe(1);
  });

  it("refuse un téléphone que le serveur ne connaît pas", async () => {
    const response = await admin.agent.post("/admin/sales").send(sale(offline(77, 1)));
    expect(response.status).toBe(400);
    expect(await prisma.order.count()).toBe(0);
  });

  it("refuse une vente de plus de 14 jours et ramène une heure dans le futur à maintenant", async () => {
    const device = await newDevice();
    const old = await admin.agent.post("/admin/sales").send(sale(offline(device, 1, { soldAt: "2026-11-01T10:00:00+01:00" })));
    expect(old.status).toBe(400);

    const future = await admin.agent.post("/admin/sales").send(sale(offline(device, 2, { soldAt: "2026-12-09T23:00:00+01:00" })));
    expect(future.status).toBe(201);
    const order = await prisma.order.findFirstOrThrow({ where: { dailyNumber: 10_002 } });
    expect(order.createdAt.getTime()).toBeLessThanOrEqual(Date.now());
  });

  it("garde les règles du serveur : une vente hors ligne sans journée de caisse ouverte est refusée", async () => {
    const device = await newDevice();
    // La vente a eu lieu un jour où la caisse n'a pas été ouverte.
    const response = await admin.agent.post("/admin/sales").send(sale(offline(device, 1, { soldAt: "2026-12-08T11:00:00+01:00" })));
    expect(response.status).toBe(409);
    expect(await prisma.order.count()).toBe(0);
  });

  it("refuse un bloc hors ligne mal formé", async () => {
    const response = await admin.agent.post("/admin/sales").send(sale({ clientId: "pas-un-uuid", device: 1, seq: 1, soldAt: "hier" }));
    expect(response.status).toBe(400);
  });

  it("le client retrouve sa livraison avec son numéro H au suivi (une vente au comptoir ne se suit pas, comme en ligne)", async () => {
    const device = await newDevice();
    await admin.agent
      .post("/admin/orders")
      .send({
        fulfillment: "delivery",
        fullName: "Amine Test",
        phone: "0555 12 34 56",
        wilaya: "Alger",
        commune: "Kouba",
        address: "12 rue des Frères Bouadou",
        lines: [{ reference: "IP-NEW-256", quantity: 1 }],
        offline: offline(device, 2),
      })
      .expect(201);
    const tracked = await request(app).post("/orders/track").send({ number: "091226-H1-02", phone: "0555123456" });
    expect(tracked.status).toBe(200);
    expect(tracked.body.data.reference).toBe("091226-H1-02");
  });
});

describe("échange, commande par téléphone et réparation faits hors ligne", () => {
  it("la commande saisie par téléphone", async () => {
    const device = await newDevice();
    const response = await admin.agent.post("/admin/orders").send({
      fulfillment: "delivery",
      fullName: "Amine Test",
      phone: "0555 12 34 56",
      wilaya: "Alger",
      commune: "Kouba",
      address: "12 rue des Frères Bouadou",
      lines: [{ reference: "IP-NEW-256", quantity: 1 }],
      offline: offline(device, 4),
    });
    expect(response.status, JSON.stringify(response.body)).toBe(201);
    expect(response.body.data.reference).toBe("091226-H1-04");
    const order = await prisma.order.findFirstOrThrow();
    expect(order).toMatchObject({ type: "delivery", status: "pending" });
    expect(order.offlineSyncedAt).not.toBeNull();
  });

  it("l'échange", async () => {
    const device = await newDevice();
    const response = await admin.agent.post("/admin/exchanges").send({
      fullName: "Amine Test",
      phone: "0555 12 34 56",
      method: "cash",
      lines: [{ reference: "IP-NEW-256", quantity: 1 }],
      tradeIns: [
        {
          deviceModelId: catalog.iphone.id,
          color: "Titane naturel",
          price: 150_000,
          options: { Stockage: "256 Go" },
          grade: 8,
          batteryHealth: 88,
          replacedParts: [],
          compatibleParts: [],
          defects: ["Rayure légère au dos"],
          limitations: [],
          withBox: false,
          details: "Rendu avec son chargeur",
          warrantyMonths: 3,
          origin: "Europe",
        },
      ],
      offline: offline(device, 5),
    });
    expect(response.status, JSON.stringify(response.body)).toBe(201);
    expect(response.body.data.reference).toBe("091226-H1-05");
    expect(await prisma.tradeIn.count()).toBe(1);
  });

  it("la réparation a sa propre série : « R-091226-H1-01 », sans gêner la commande H1-01", async () => {
    const device = await newDevice();
    await admin.agent.post("/admin/sales").send(sale(offline(device, 1))).expect(201);
    const response = await admin.agent
      .post("/admin/repairs")
      .send({
        fullName: "Karim Benali",
        phone: "0550 12 34 56",
        deviceName: "iPhone 13",
        issue: "L'écran ne s'allume plus",
        offline: offline(device, 1),
      });
    expect(response.status, JSON.stringify(response.body)).toBe(201);
    expect(response.body.data.reference).toBe("R-091226-H1-01");
    const repair = await prisma.repair.findFirstOrThrow();
    expect(repair.offlineSyncedAt).not.toBeNull();

    // Un renvoi de la réparation ne crée pas une deuxième fiche.
    const block = { clientId: repair.clientId, device, seq: 1, soldAt: "2026-12-09T14:12:00+01:00" };
    const again = await admin.agent
      .post("/admin/repairs")
      .send({ fullName: "Karim Benali", phone: "0550 12 34 56", deviceName: "iPhone 13", issue: "L'écran ne s'allume plus", offline: block });
    expect(again.status).toBe(200);
    expect(await prisma.repair.count()).toBe(1);
  });
});

describe("lecture d'un numéro hors ligne", () => {
  it("accepte les façons de l'écrire, et refuse ce qui n'en est pas un", () => {
    expect(readReference("091226-H2-03")).toBe("091226-H2-03");
    expect(readReference("091226 h2 3 ")).toBeNull();
    expect(readReference("091226 h2 03")).toBe("091226-H2-03");
    expect(readReference("r-091226-h1-01")).toBe("R-091226-H1-01");
    expect(readReference("091226-01")).toBe("091226-01");
    expect(readReference("091226-H-01")).toBeNull();
  });
});
