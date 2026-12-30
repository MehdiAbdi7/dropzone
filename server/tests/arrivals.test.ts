import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/config/db.js";
import { createCatalog, loginAs, resetDb } from "./helpers.js";

// Les derniers arrivages de l'accueil (12/11, demande de Mehdi) : les variantes remontent quand
// le magasin ajoute du stock, pas seulement quand la fiche du modèle est créée.
let catalog: Awaited<ReturnType<typeof createCatalog>>;
let admin: Awaited<ReturnType<typeof loginAs>>["agent"];
let galaxy: { id: number; variants: { id: number }[] };

const longAgo = new Date("2026-01-01T00:00:00Z");
const arrivals = async () => {
  const names = (await request(app).get("/products?sort=arrivages&appareils=1&enstock=1")).body.data.map(
    (product: { name: string }) => product.name,
  );
  return [...new Set(names)];
};

const setArrival = async (productId: number, stockedAt: Date) => {
  await prisma.product.update({ where: { id: productId }, data: { stockedAt } });
  await prisma.productVariant.updateMany({ where: { productId }, data: { stockedAt } });
};

beforeEach(async () => {
  await resetDb();
  catalog = await createCatalog();
  ({ agent: admin } = await loginAs("admin"));
  galaxy = await prisma.product.create({
    data: {
      name: "Galaxy S24 Ultra",
      slug: "galaxy-s24-ultra",
      description: "Grand écran",
      categoryId: catalog.phones.id,
      deviceModelId: catalog.galaxy.id,
      brandId: catalog.samsungBrand.id,
      status: "published",
      variants: { create: [{ reference: "S24U-NEW", price: 170000, stock: 2, warrantyMonths: 12 }] },
    },
    select: { id: true, variants: { select: { id: true } } },
  });
  // L'iPhone du catalogue est arrivé il y a longtemps, le Galaxy un peu après.
  await setArrival(catalog.phone.id, longAgo);
  await setArrival(galaxy.id, new Date("2026-02-01T00:00:00Z"));
});

const galaxyBody = (variant: { stock: number; price?: number }) => ({
  name: "Galaxy S24 Ultra",
  description: "Grand écran",
  categoryId: catalog.phones.id,
  deviceModelId: catalog.galaxy.id,
  brandId: catalog.samsungBrand.id,
  status: "published",
  variants: [{ id: galaxy.variants[0].id, reference: "S24U-NEW", price: variant.price ?? 170000, stock: variant.stock, condition: "new", warrantyMonths: 12 }],
});

describe("Derniers arrivages", () => {
  it("range les appareils du dernier arrivage au plus ancien", async () => {
    expect(await arrivals()).toEqual(["Galaxy S24 Ultra", "iPhone 15 Pro Max"]);
  });

  it("un nouvel exemplaire fait remonter le produit", async () => {
    const response = await admin.post(`/admin/models/${catalog.iphone.id}/variants`).send({
      reference: "IP-NEW-512",
      price: 260000,
      stock: 1,
      condition: "new",
      warrantyMonths: 12,
      options: { Stockage: "512 Go" },
      color: "Titane noir",
    });
    expect(response.status).toBe(201);
    expect(await arrivals()).toEqual(["iPhone 15 Pro Max", "Galaxy S24 Ultra"]);
  });

  it("renvoie l'article arrivé avec sa photo et sa couleur", async () => {
    const colorPhoto = "https://example.com/galaxy-noir.webp";
    await prisma.modelColorPhoto.create({
      data: { deviceModelId: catalog.galaxy.id, color: "Noir", url: colorPhoto },
    });
    await admin
      .post(`/admin/models/${catalog.galaxy.id}/variants`)
      .send({
        reference: "S24U-BLACK",
        price: 180000,
        stock: 1,
        condition: "new",
        warrantyMonths: 12,
        options: { Stockage: "256 Go" },
        color: "Noir",
      })
      .expect(201);

    const response = await request(app).get("/products?sort=arrivages&appareils=1&enstock=1&limit=12");
    expect(response.status).toBe(200);
    expect(response.body.data[0]).toMatchObject({
      id: galaxy.id,
      arrivalColor: "Noir",
      image: colorPhoto,
      minPrice: 180000,
      hasNew: true,
      newStock: 1,
    });
    expect(response.body.data[0].arrivalVariantId).toEqual(expect.any(Number));
    expect(response.body.data[0].arrivalReference).toEqual(expect.any(String));
    expect(response.body.data.filter((product: { id: number }) => product.id === galaxy.id)).toHaveLength(2);
  });

  it("renvoie les options de l'article arrivé, et la batterie d'une occasion seulement", async () => {
    await prisma.productVariant.create({
      data: {
        productId: galaxy.id,
        reference: "S24U-OCC",
        price: 120000,
        stock: 1,
        condition: "refurbished",
        batteryHealth: 87,
        warrantyMonths: 3,
        options: { Couleur: "Noir", Stockage: "256 Go", RAM: "12 Go" },
      },
    });

    const { data } = (await request(app).get("/products?sort=arrivages&appareils=1&enstock=1&limit=12")).body;

    expect(data[0]).toMatchObject({ arrivalOptions: { Couleur: "Noir", Stockage: "256 Go", RAM: "12 Go" }, arrivalBattery: 87 });
    expect(data.find((product: { arrivalReference: string }) => product.arrivalReference === "S24U-NEW").arrivalBattery).toBeNull();
  });

  it("un stock qui augmente fait remonter le produit", async () => {
    await setArrival(catalog.phone.id, new Date("2026-03-01T00:00:00Z"));
    await admin.patch(`/admin/products/${galaxy.id}`).send(galaxyBody({ stock: 5 })).expect(200);
    expect(await arrivals()).toEqual(["Galaxy S24 Ultra", "iPhone 15 Pro Max"]);
  });

  it("un stock qui baisse ou un prix changé ne le fait pas remonter", async () => {
    await setArrival(catalog.phone.id, new Date("2026-03-01T00:00:00Z"));
    await admin.patch(`/admin/products/${galaxy.id}`).send(galaxyBody({ stock: 1, price: 160000 })).expect(200);
    expect(await arrivals()).toEqual(["iPhone 15 Pro Max", "Galaxy S24 Ultra"]);
  });

  it("une nouvelle variante dans le formulaire fait remonter le produit", async () => {
    await setArrival(catalog.phone.id, new Date("2026-03-01T00:00:00Z"));
    const body = galaxyBody({ stock: 2 });
    body.variants.push({ reference: "S24U-NEW-1TO", price: 210000, stock: 1, condition: "new", warrantyMonths: 12 } as never);
    await admin.patch(`/admin/products/${galaxy.id}`).send(body).expect(200);
    expect((await arrivals())[0]).toBe("Galaxy S24 Ultra");
  });

  it("une variante remise en ligne après un brouillon passe en tête des arrivages", async () => {
    await setArrival(catalog.phone.id, new Date("2026-03-01T00:00:00Z"));
    const body = galaxyBody({ stock: 2 });
    const variant = body.variants[0] as (typeof body.variants)[number] & { status?: string };
    await admin.patch(`/admin/products/${galaxy.id}`).send({ ...body, variants: [{ ...variant, status: "draft" }] }).expect(200);
    await admin.patch(`/admin/products/${galaxy.id}`).send({ ...body, variants: [{ ...variant, status: "published" }] }).expect(200);
    expect((await arrivals())[0]).toBe("Galaxy S24 Ultra");
  });

  it("une variante déjà publiée et réenregistrée ne remonte pas", async () => {
    await setArrival(catalog.phone.id, new Date("2026-03-01T00:00:00Z"));
    await admin.patch(`/admin/products/${galaxy.id}`).send(galaxyBody({ stock: 2 })).expect(200);
    expect((await arrivals())[0]).toBe("iPhone 15 Pro Max");
  });

  it("n'inclut ni les accessoires ni les appareils épuisés", async () => {
    await prisma.product.update({ where: { id: catalog.charger.id }, data: { stockedAt: new Date("2026-06-01T00:00:00Z") } });
    await prisma.productVariant.updateMany({ where: { productId: galaxy.id }, data: { stock: 0 } });
    expect(await arrivals()).toEqual(["iPhone 15 Pro Max"]);
  });

  it("range les accessoires par dernier arrivage, une carte par produit", async () => {
    const cable = { name: "Câble", slug: "cable", description: "x", categoryId: catalog.accessories.id, status: "published" as const };
    await prisma.product.create({ data: { ...cable, variants: { create: ["1 m", "2 m"].map((size) => ({ reference: `CAB-${size}`, price: 1500, stock: 3, options: { Longueur: size } })) } } });
    const names = async () => {
      const { body } = await request(app).get("/products").query({ reassort: "1", enstock: "1", category: "accessoires" }).expect(200);
      return body.data.map((product: { slug: string }) => product.slug).filter((slug: string) => slug === "cable" || slug === catalog.charger.slug);
    };
    expect(await names()).toEqual(["cable", catalog.charger.slug]);
    await prisma.product.update({ where: { id: catalog.charger.id }, data: { stockedAt: new Date(Date.now() + 60_000) } });
    expect(await names()).toEqual([catalog.charger.slug, "cable"]);
  });

  it("un produit créé est un arrivage", async () => {
    const before = await prisma.product.findUniqueOrThrow({ where: { id: galaxy.id }, select: { stockedAt: true } });
    const created = await prisma.product.create({
      data: { name: "Neuf", slug: "neuf", description: "x", categoryId: catalog.phones.id, status: "published" },
      select: { stockedAt: true },
    });
    expect(created.stockedAt.getTime()).toBeGreaterThan(before.stockedAt.getTime());
  });
});
