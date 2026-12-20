import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/config/db.js";
import { createCatalog, loginAs, resetDb } from "./helpers.js";

// La page « Stock » fusionnée (20/12) : filtres en stock / rupture, neuf / occasion, fiches à compléter, et les compteurs.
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

describe("GET /admin/products/summary", () => {
  it("compte les produits et la valeur du stock, filtres de base compris", async () => {
    await createCatalog();
    await prisma.productVariant.updateMany({ where: { reference: "IP-NEW-256" }, data: { purchasePrice: 200_000 } });
    const { agent } = await loginAs("admin");

    const { data } = (await agent.get("/admin/products/summary?category=smartphones")).body;
    // iPhone (3 neufs, 2 occasions) et le Flip en brouillon (2 neufs).
    expect(data).toMatchObject({ all: 2, inStock: 2, out: 0, drafts: 1, incomplete: 2 });
    expect(data.saleValue).toBe(3 * 245_000 + 185_000 + 150_000 + 2 * 175_000);
    expect(data.purchaseValue).toBe(3 * 200_000);
    // Deux occasions et le Flip n'ont pas de prix d'achat : la valeur d'achat le dit.
    expect(data.unitsWithoutCost).toBe(4);
  });

  it("ne donne aucun prix d'achat au vendeur, et refuse le technicien", async () => {
    await createCatalog();
    const { agent: seller } = await loginAs("seller");
    const { data } = (await seller.get("/admin/products/summary")).body;
    expect(data.all).toBeGreaterThan(0);
    expect(data).not.toHaveProperty("purchaseValue");
    expect(data).not.toHaveProperty("unitsWithoutCost");

    const { agent: technician } = await loginAs("technician");
    await technician.get("/admin/products/summary").expect(403);
  });
});
