import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/config/db.js";
import { loginAs, resetDb } from "./helpers.js";

// La feuille du catalogue (07/12) : tous les produits avec leurs variantes, rangés par catégorie, marque, série et modèle,
// pour l'impression. Le prix d'achat n'en sort que pour l'admin (comme partout).
beforeEach(resetDb);

async function seed() {
  const phones = await prisma.category.create({ data: { name: "Smartphones", slug: "smartphones", kind: "phone" } });
  const brand = await prisma.brand.create({ data: { categoryId: phones.id, name: "iPhone", slug: "iphone" } });
  const series = await prisma.series.create({ data: { brandId: brand.id, name: "iPhone 15", slug: "iphone-15" } });
  const model = await prisma.deviceModel.create({
    data: { brand: "Apple", name: "iPhone 15 Pro", slug: "iphone-15-pro", kind: "phone", seriesId: series.id },
  });
  await prisma.product.create({
    data: {
      name: "iPhone 15 Pro",
      slug: "iphone-15-pro",
      description: "",
      categoryId: phones.id,
      brandId: brand.id,
      deviceModelId: model.id,
      status: "published",
      variants: {
        create: [
          { reference: "IP15-128", price: 180000, purchasePrice: 150000, stock: 3, options: { Stockage: "128 Go" }, warrantyMonths: 12 },
          { reference: "IP15-256", price: 200000, purchasePrice: 170000, stock: 0, options: { Stockage: "256 Go" }, status: "draft" },
        ],
      },
    },
  });
  // Un accessoire sans modèle ni série.
  const accessories = await prisma.category.create({ data: { name: "Accessoires", slug: "accessoires", kind: "accessory" } });
  await prisma.product.create({
    data: { name: "Câble USB-C", slug: "cable-usb-c", description: "", categoryId: accessories.id, status: "draft", variants: { create: [{ reference: "CAB", price: 900, stock: 20 }] } },
  });
}

describe("GET /admin/catalog/sheet", () => {
  it("donne chaque produit avec sa catégorie, sa marque, sa série, son modèle et ses variantes, brouillons compris", async () => {
    await seed();
    const { agent } = await loginAs("admin");
    const products = (await agent.get("/admin/catalog/sheet").expect(200)).body.data as {
      name: string;
      status: string;
      category: { name: string };
      brand: { name: string } | null;
      series: { name: string } | null;
      model: { name: string } | null;
      variants: { price: number; purchasePrice: number | null; stock: number; status: string; options: Record<string, string>; reference: string | null }[];
    }[];
    const phone = products.find((product) => product.name === "iPhone 15 Pro")!;
    expect(phone).toMatchObject({ status: "published", category: { name: "Smartphones" }, brand: { name: "iPhone" }, series: { name: "iPhone 15" }, model: { name: "iPhone 15 Pro" } });
    expect(phone.variants).toHaveLength(2);
    expect(phone.variants[0]).toHaveProperty("serialNumber");
    expect(phone.variants[0]).toHaveProperty("compatibleParts");
    expect(phone.variants[0]).toHaveProperty("references");
    expect(phone.variants.find((variant) => variant.reference === "IP15-128")).toMatchObject({ price: 180000, purchasePrice: 150000, stock: 3, options: { Stockage: "128 Go" } });
    expect(phone.variants.find((variant) => variant.status === "draft")).toBeDefined();
    const cable = products.find((product) => product.name === "Câble USB-C")!;
    expect(cable).toMatchObject({ status: "draft", brand: null, series: null, model: null });
  });

  it("le Magasin la voit, mais sans aucun prix d'achat", async () => {
    await seed();
    const { agent } = await loginAs("store_manager");
    const response = await agent.get("/admin/catalog/sheet").expect(200);
    expect(JSON.stringify(response.body)).not.toContain("purchasePrice");
    expect(JSON.stringify(response.body)).toContain("180000");
  });

  it("un client et un anonyme n'y ont pas accès", async () => {
    const { agent } = await loginAs("customer");
    await agent.get("/admin/catalog/sheet").expect(403);
    await request(app).get("/admin/catalog/sheet").expect(401);
  });
});
