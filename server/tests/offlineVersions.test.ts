import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/config/db.js";
import { offlineCounts, offlineVersions } from "../src/modules/offline/offline.service.js";
import { createCatalog, loginAs, resetDb } from "./helpers.js";

// Les versions du hors ligne (13/12) : les déclencheurs de la base notent chaque écriture par zone, le téléphone compare.
beforeEach(resetDb);

describe("Versions du hors ligne", () => {
  it("une écriture dans le catalogue ne fait bouger que sa zone (et « data »)", async () => {
    const before = await offlineVersions();
    await createCatalog();
    const after = await offlineVersions();
    expect(after.catalog).toBeGreaterThan(before.catalog);
    expect(after.data).toBeGreaterThan(before.data);
    expect(after.orders).toBe(before.orders);
  });

  it("sans écriture, les numéros ne bougent pas", async () => {
    await createCatalog();
    const first = await offlineVersions();
    expect(await offlineVersions()).toEqual(first);
  });

  it("une écriture annulée ne laisse aucune trace", async () => {
    const before = await offlineVersions();
    await prisma
      .$transaction(async (tx) => {
        await tx.category.create({ data: { name: "Annulée", slug: "annulee", kind: "phone" } });
        throw new Error("annule");
      })
      .catch(() => undefined);
    expect(await offlineVersions()).toEqual(before);
  });

  it("l'ancien journal est effacé mais le dernier numéro de chaque zone reste", async () => {
    await createCatalog();
    const last = await offlineVersions();
    const later = new Date(Date.now() + 30 * 86_400_000);
    expect(await offlineVersions(later)).toEqual(last);
    expect(await prisma.dataChange.count()).toBeLessThanOrEqual(4);
  });

  it("les nombres suivent la base : une photo en double ou hors de Cloudinary ne compte pas", async () => {
    await createCatalog();
    const before = await offlineCounts();
    expect(before.products).toBe(await prisma.product.count());
    const product = await prisma.product.findFirstOrThrow();
    const url = "https://res.cloudinary.com/demo/image/upload/v1/nouvelle.webp";
    await prisma.productImage.createMany({ data: [url, url, "https://exemple.dz/a.jpg"].map((one, position) => ({ productId: product.id, url: one, position: position + 5 })) });
    expect(await offlineCounts()).toEqual({ ...before, photos: before.photos + 1 });
  });

  it("la route est ouverte à tout le personnel, pas aux clients", async () => {
    const { agent } = await loginAs("store_manager", "vendeur-v@test.dz");
    const response = await agent.get("/admin/offline/versions");
    expect(response.status).toBe(200);
    expect(Object.keys(response.body.data).sort()).toEqual(["catalog", "counts", "data", "orders", "repairs"]);
    const { agent: customer } = await loginAs("customer", "client-v@test.dz");
    expect((await customer.get("/admin/offline/versions")).status).toBe(403);
    expect((await request(app).get("/admin/offline/versions")).status).toBe(401);
  });
});
