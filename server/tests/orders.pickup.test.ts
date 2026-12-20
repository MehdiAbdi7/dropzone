import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/config/db.js";
import { createCatalog, customer, loginAs, previewThenOrder, resetDb } from "./helpers.js";

// Le retrait au magasin (14/11) : le client choisit l'un des deux jours proposés et une heure ; le
// téléphone est réservé (stock retiré) jusqu'à la fermeture du magasin le jour choisi ; il paie au magasin.
const stockOf = async (reference: string) => (await prisma.productVariant.findUniqueOrThrow({ where: { reference } })).stock;
const at = (algiers: string) => new Date(`${algiers}+01:00`);

// Le client envoie le jour exact choisi (« 2026-11-15 »), parmi les deux jours que le formulaire
// propose : le serveur n'a pas à deviner ce que « demain » voulait dire à 23h59.
const TODAY = "2026-11-14";
const TOMORROW = "2026-11-15";
const DAY_AFTER = "2026-11-16";

// Un retrait : pas d'adresse, un jour et une heure.
const pickup = (pickupDate: string, pickupTime: string) => ({
  fulfillment: "pickup",
  pickupDate,
  pickupTime,
  wilaya: undefined,
  commune: undefined,
  address: undefined,
});

beforeEach(async () => {
  await resetDb();
  await createCatalog();
  // Le 14/11/2026 à 10h, heure d'Alger (un samedi). Seule la date est figée : les timers
  // restent réels pour la base et supertest.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(at("2026-11-14T10:00"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("POST /orders en retrait au magasin", () => {
  it("réserve l'appareil : stock retiré, sans frais de livraison, sans jour ni fin de réservation", async () => {
    await prisma.storeSettings.update({ where: { id: 1 }, data: { reservationAdvance: 3_000, ccpNumber: "0012345678 90" } });
    const before = await stockOf("IP-NEW-256");
    const response = await previewThenOrder([{ reference: "IP-NEW-256", quantity: 1 }], { fulfillment: "pickup" });
    await prisma.storeSettings.update({ where: { id: 1 }, data: { reservationAdvance: 0, ccpNumber: "" } });
    expect(response.status).toBe(201);
    expect(await stockOf("IP-NEW-256")).toBe(before - 1);

    const order = await prisma.order.findFirstOrThrow();
    expect(order).toMatchObject({ status: "reserved", type: "pickup", shippingFee: 0, wilaya: null, address: null, reservedUntil: null });
    expect(order.total).toBe(order.subtotal);
  });

  it("numérote chaque commande dans sa journée", async () => {
    const first = await previewThenOrder([{ reference: "IP-NEW-256", quantity: 1 }], pickup(TODAY, "15:00"));
    const second = await previewThenOrder([{ reference: "IP-NEW-256", quantity: 1 }]);
    expect([first.body.data.dailyNumber, second.body.data.dailyNumber]).toEqual([1, 2]);
  });

  it("n'exige pas d'adresse pour un retrait, et l'exige toujours pour une livraison", async () => {
    const delivery = await previewThenOrder([{ reference: "IP-NEW-256", quantity: 1 }], {
      fulfillment: "delivery",
      address: undefined,
    });
    expect(delivery.status).toBe(400);
    const withoutChoice = await previewThenOrder([{ reference: "IP-NEW-256", quantity: 1 }], { fulfillment: undefined });
    expect(withoutChoice.status).toBe(201);
    expect((await prisma.order.findFirstOrThrow()).type).toBe("delivery");
  });
});

describe("POST /orders/preview", () => {
  it("n'ajoute pas de frais de livraison à un retrait", async () => {
    // Un petit panier : en livraison, il paierait les frais.
    const items = [{ reference: "COQ-IP15PM", quantity: 1 }];
    const delivery = await request(app).post("/orders/preview").send({ items });
    const pickupPreview = await request(app).post("/orders/preview").send({ items, fulfillment: "pickup" });
    expect(delivery.body.data.shippingFee).toBeGreaterThan(0);
    expect(pickupPreview.body.data.shippingFee).toBe(0);
    expect(pickupPreview.body.data.total).toBe(pickupPreview.body.data.subtotal);
  });
});

it("le client de test reste une livraison par défaut", () => {
  expect(customer).not.toHaveProperty("fulfillment");
});

describe("POST /orders/track d'un retrait", () => {
  it("renvoie le type, le numéro du jour, le jour et l'heure du retrait", async () => {
    const placed = await previewThenOrder([{ reference: "IP-NEW-256", quantity: 1 }], pickup(TOMORROW, "15:30"));
    const response = await request(app).post("/orders/track").send({ number: placed.body.data.number, phone: "0555123456" });
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      type: "pickup",
      status: "reserved",
      dailyNumber: 1,
      pickupDate: "2026-11-15",
      pickupTime: "15:30",
    });
  });

  // L'IMEI et la batterie sont pour le back-office seulement (16/12) : le suivi du client ne les reçoit pas.
  it("ne donne au client ni IMEI ni batterie", async () => {
    const placed = await previewThenOrder([{ reference: "IP-NEW-256", quantity: 1 }], pickup(TOMORROW, "15:30"));
    const response = await request(app).post("/orders/track").send({ number: placed.body.data.number, phone: "0555123456" });
    expect(response.body.data.items[0]).not.toHaveProperty("serialNumber");
    expect(response.body.data.items[0]).not.toHaveProperty("batteryHealth");
  });
});

describe("GET /admin/orders par type", () => {
  it("ne renvoie que les retraits, avec leur numéro du jour et leur créneau", async () => {
    await previewThenOrder([{ reference: "IP-NEW-256", quantity: 1 }]);
    await previewThenOrder([{ reference: "IP-NEW-256", quantity: 1 }], pickup(TOMORROW, "15:30"));
    const { agent } = await loginAs("admin");
    const response = await agent.get("/admin/orders?type=pickup");
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({ type: "pickup", dailyNumber: 2, pickupTime: "15:30" });
    expect(response.body.data[0].pickupDate.slice(0, 10)).toBe("2026-11-15");
    expect((await agent.get("/admin/orders?type=delivery")).body.data).toHaveLength(1);
  });
});
