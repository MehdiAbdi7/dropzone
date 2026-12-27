import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/config/db.js";
import { createCatalog, loginAs, resetDb } from "./helpers.js";

// La page « Stock » fusionnée (20/12) : filtres en stock / rupture, neuf / occasion, fiches à compléter, 
beforeEach(resetDb);

const names = (body: { data: { name: string }[] }) => body.data.map((product) => product.name).sort();

describe("GET /admin/products, les filtres", () => {
  it("filtre la rupture et le stock, et respecte l'état demandé", async () => {
    const { charger, phone } = await createCatalog();
    await prisma.productVariant.updateMany({ where: { productId: charger.id }, data: { stock: 0 } });
    const { agent } = await loginAs("admin");

    expect(names((await agent.get("/admin/products?stock=out")).body)).toEqual(["Chargeur USB-C 20 W"]);
    expect(names((await agent.get("/admin/products?stock=in")).body)).not.toContain("Chargeur USB-C 20 W");

    // L'iPhone a des occasions en stock, mais plus aucun neuf : en rupture pour le neuf seulement.
    await prisma.productVariant.updateMany({ where: { productId: phone.id, condition: "new" }, data: { stock: 0 } });
    expect(names((await agent.get("/admin/products?stock=out&condition=new")).body)).toContain("iPhone 15 Pro Max");
    expect(names((await agent.get("/admin/products?stock=out&condition=refurbished")).body)).toEqual([]);
    expect(names((await agent.get("/admin/products?condition=refurbished")).body)).toEqual(["iPhone 15 Pro Max"]);
  });

  it("« à compléter » : sans photo, ou sans prix d'achat pour le Gérant seulement", async () => {
    const { charger } = await createCatalog();
    await prisma.productImage.create({ data: { productId: charger.id, url: "https://x.test/a.webp", publicId: "a", position: 0 } });

    const { agent: admin } = await loginAs("admin");
    expect(names((await admin.get("/admin/products?incomplete=1")).body)).toContain("Chargeur USB-C 20 W");

    const { agent: seller } = await loginAs("store_manager");
    expect(names((await seller.get("/admin/products?incomplete=1")).body)).not.toContain("Chargeur USB-C 20 W");
  });

  it("trie par dernière entrée en stock et donne sa date", async () => {
    const { charger } = await createCatalog();
    await prisma.product.update({ where: { id: charger.id }, data: { stockedAt: new Date("2030-01-01") } });
    const { agent } = await loginAs("admin");
    const { data } = (await agent.get("/admin/products?sort=stocked-desc")).body;
    expect(data[0].name).toBe("Chargeur USB-C 20 W");
    expect(data[0].stockedAt).toBe("2030-01-01T00:00:00.000Z");
  });
});

describe("le filtre par série", () => {
  it("ne garde que les produits des modèles de la série", async () => {
    const { phone } = await createCatalog();
    const brand = await prisma.brand.findFirstOrThrow({ where: { id: phone.brandId! } });
    const series = await prisma.series.create({ data: { brandId: brand.id, name: "Série test", slug: "serie-test" } });
    const model = await prisma.deviceModel.create({ data: { brand: "Apple", name: "Modèle test", slug: "modele-test", kind: "phone", seriesId: series.id } });
    await prisma.product.update({ where: { id: phone.id }, data: { deviceModelId: model.id } });
    const { agent } = await loginAs("admin");

    expect(names((await agent.get(`/admin/products?series=${series.id}`)).body)).toEqual([phone.name]);
  });
});

describe("la Vitrine", () => {
  it("dit ce qui manque à chaque produit : photo, description, caractéristiques", async () => {
    const { charger } = await createCatalog();
    await prisma.product.update({ where: { id: charger.id }, data: { description: "", specs: {} } });
    const { agent } = await loginAs("admin");
    const row = (await agent.get("/admin/products?q=Chargeur")).body.data.find((product: { id: number }) => product.id === charger.id);
    // Un accessoire n'a pas de caractéristiques à remplir : elles ne lui manquent pas.
    expect(row.missing).toEqual(["photo", "description"]);

    await prisma.productImage.create({ data: { productId: charger.id, url: "https://x.test/a.webp", publicId: "a", position: 0 } });
    await prisma.product.update({ where: { id: charger.id }, data: { description: "20 W", specs: { Puissance: "20 W" } } });
    const after = (await agent.get("/admin/products?q=Chargeur")).body.data.find((product: { id: number }) => product.id === charger.id);
    expect(after.missing).toEqual([]);
    expect(after).not.toHaveProperty("description");
  });

  it("donne le prix par état, avec « plusieurs » quand ils diffèrent", async () => {
    const { charger } = await createCatalog();
    const { agent } = await loginAs("admin");
    const row = (await agent.get("/admin/products?q=Chargeur")).body.data.find((product: { id: number }) => product.id === charger.id);
    expect(row.prices.new).toMatchObject({ from: expect.any(Number), several: expect.any(Boolean) });
    expect(row.prices.refurbished).toBeNull();
  });

  it("filtre les fiches à compléter et les complètes", async () => {
    const { charger } = await createCatalog();
    await prisma.productImage.create({ data: { productId: charger.id, url: "https://x.test/a.webp", publicId: "a", position: 0 } });
    await prisma.product.update({ where: { id: charger.id }, data: { description: "20 W", specs: { Puissance: "20 W" } } });
    const { agent } = await loginAs("admin");
    expect(names((await agent.get("/admin/products?showcase=complete")).body)).toEqual(["Chargeur USB-C 20 W"]);
    expect(names((await agent.get("/admin/products?showcase=incomplete")).body)).not.toContain("Chargeur USB-C 20 W");
  });
});
