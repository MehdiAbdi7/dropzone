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

    const { agent: seller } = await loginAs("seller");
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

// Le seuil de stock bas (20/12) : par variante neuve, 2 quand rien n'est saisi, 0 pour ne jamais alerter.
describe("le stock bas", () => {
  it("liste les neufs publiés sous leur seuil, sans les ruptures ni les occasions", async () => {
    const { charger, phoneCase } = await createCatalog();
    const set = (reference: string, data: { stock?: number; lowStockAt?: number }) => prisma.productVariant.update({ where: { reference }, data });
    const { agent } = await loginAs("admin");
    const low = async () => (await agent.get("/admin/products?stock=low&category=accessoires")).body;

    // Chargeur : 5 en stock, seuil par défaut 2 : pas bas. Coque : 10.
    expect(names(await low())).toEqual([]);
    await set("CHG-20W", { stock: 2 });
    await set("COQ-IP15PM", { lowStockAt: 10 });
    const body = await low();
    expect(names(body)).toEqual([charger.name, phoneCase.name].sort());
    expect(body.data.every((product: { lowStock: boolean }) => product.lowStock)).toBe(true);

    // Zéro : jamais d'alerte. Une rupture n'est pas un stock bas.
    await set("COQ-IP15PM", { lowStockAt: 0 });
    await set("CHG-20W", { stock: 0 });
    expect(names(await low())).toEqual([]);
    expect((await agent.get("/admin/products?stock=low&condition=refurbished")).body.data).toEqual([]);
  });

  it("enregistre le seuil avec la fiche", async () => {
    const { charger } = await createCatalog();
    const { agent } = await loginAs("admin");
    const { data: product } = (await agent.get(`/admin/products/${charger.id}`)).body;
    const body = {
      name: product.name,
      description: product.description,
      categoryId: product.categoryId,
      brandId: product.brandId,
      status: product.status,
      variants: [{ id: product.variants[0].id, reference: "CHG-20W", price: 2500, stock: 5, lowStockAt: 7 }],
    };
    await agent.patch(`/admin/products/${charger.id}`).send(body).expect(200);
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { reference: "CHG-20W" } })).lowStockAt).toBe(7);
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
