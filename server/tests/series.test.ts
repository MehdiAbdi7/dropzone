import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/config/db.js";
import { fillSeries } from "../src/scripts/lib/series.js";
import { createCatalog, resetDb } from "./helpers.js";

let catalog: Awaited<ReturnType<typeof createCatalog>>;

// Un deuxième modèle de la série iPhone 15, avec des couleurs : Noir en stock, Rose épuisé
// en neuf, une affaire Bleu vendue (à ne pas montrer) et une affaire Vert en stock.
async function addIphone15() {
  const model = await prisma.deviceModel.create({
    data: {
      brand: "Apple",
      name: "iPhone 15",
      slug: "apple-iphone-15",
      kind: "phone",
      releaseYear: 2023,
    },
  });
  const product = await prisma.product.create({
    data: {
      name: "iPhone 15",
      slug: "iphone-15",
      description: "Aluminium",
      categoryId: catalog.phones.id,
      deviceModelId: model.id,
      brandId: catalog.iphoneBrand.id,
      status: "published",
      specs: {
        Écran: "6,1 pouces",
        Puce: "A16 Bionic",
        "Appareil photo": "48 Mpx",
        Batterie: "3 349 mAh",
        Connecteur: "USB-C",
      },
      variants: {
        create: [
          {
            reference: "IP15-NOIR",
            price: 165000,
            stock: 2,
            options: { Couleur: "Noir" },
          },
          {
            reference: "IP15-ROSE",
            price: 165000,
            stock: 0,
            options: { Couleur: "Rose" },
          },
          {
            reference: "IP15-R-BLEU",
            price: 99000,
            stock: 0,
            condition: "refurbished",
            grade: 9,
            batteryHealth: 90,
            withBox: false,
            options: { Couleur: "Bleu" },
          },
          {
            reference: "IP15-R-VERT",
            price: 120000,
            stock: 1,
            condition: "refurbished",
            grade: 9,
            batteryHealth: 88,
            withBox: false,
            options: { Couleur: "Vert" },
          },
        ],
      },
    },
  });
  return { model, product };
}

beforeEach(async () => {
  await resetDb();
  catalog = await createCatalog();
});

describe("GET /series : les séries d'une marque", () => {
  it("donne chaque série avec ses modèles, son prix « dès » et de quoi faire l'affiche de secours", async () => {
    await fillSeries(prisma);
    const response = await request(app).get(
      "/series?category=smartphones&brand=iphone",
    );
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([
      {
        name: "iPhone 15",
        slug: "iphone-15",
        coverUrl: null,
        models: ["iPhone 15 Pro Max"],
        // Le plus bas en stock : l'affaire Wi-Fi à 150 000 DA (la vendue à 120 000 ne compte pas).
        fromPrice: 150000,
        // Chaque prix en stock, pour le filtre par budget : l'épuisé et le vendu n'y sont pas.
        prices: expect.arrayContaining([150000]),
        // Chaque appareil en stock avec ses prix, pour la recherche par usage et budget (24/12).
        devices: [
          expect.objectContaining({ name: "iPhone 15 Pro Max", slug: "iphone-15-pro-max", offers: expect.arrayContaining([expect.objectContaining({ condition: "refurbished", price: 150000 })]) }),
        ],
        soldOut: false,
        fallback: { image: null, color: null },
      },
    ]);
  });

  it("met d'abord la série dont le modèle est le plus récent", async () => {
    const model = await prisma.deviceModel.create({
      data: {
        brand: "Apple",
        name: "iPhone 16",
        slug: "apple-iphone-16",
        kind: "phone",
        releaseYear: 2024,
      },
    });
    await prisma.product.create({
      data: {
        name: "iPhone 16",
        slug: "iphone-16",
        description: "Nouveau",
        categoryId: catalog.phones.id,
        deviceModelId: model.id,
        brandId: catalog.iphoneBrand.id,
        status: "published",
        variants: { create: [{ reference: "IP16", price: 190000, stock: 1 }] },
      },
    });
    await fillSeries(prisma);

    const response = await request(app).get(
      "/series?category=smartphones&brand=iphone",
    );
    expect(response.body.data.map((s: { slug: string }) => s.slug)).toEqual([
      "iphone-16",
      "iphone-15",
    ]);
  });

  it("à année égale, met d'abord la série la plus récente dans son ensemble (16e de 2025 ne fait pas passer la 16 devant la 17)", async () => {
    const add = async (name: string, releaseYear: number) => {
      const slug = name.toLowerCase().replace(/ /g, "-");
      const model = await prisma.deviceModel.create({
        data: {
          brand: "Apple",
          name,
          slug: `apple-${slug}`,
          kind: "phone",
          releaseYear,
        },
      });
      await prisma.product.create({
        data: {
          name,
          slug,
          description: name,
          categoryId: catalog.phones.id,
          deviceModelId: model.id,
          brandId: catalog.iphoneBrand.id,
          status: "published",
          variants: {
            create: [{ reference: slug.toUpperCase(), price: 100000, stock: 1 }],
          },
        },
      });
    };
    await add("iPhone 16", 2024);
    await add("iPhone 16e", 2025);
    await add("iPhone 17", 2025);
    await fillSeries(prisma);

    const response = await request(app).get(
      "/series?category=smartphones&brand=iphone",
    );
    expect(response.body.data.map((s: { slug: string }) => s.slug)).toEqual([
      "iphone-17",
      "iphone-16",
      "iphone-15",
    ]);
  });

  it("cite aussi les modèles pas encore en vente, et garde la lueur de secours du premier en vente", async () => {
    await prisma.deviceModel.create({
      data: {
        brand: "Apple",
        name: "iPhone 15 Plus",
        slug: "apple-iphone-15-plus",
        kind: "phone",
        releaseYear: 2023,
        colors: ["Jaune"],
      },
    });
    await fillSeries(prisma);
    await prisma.deviceModel.updateMany({
      where: { name: "iPhone 15 Plus" },
      data: { seriesPosition: 0 },
    });
    // Sans lueur choisie, la première couleur officielle du Pro Max.
    await prisma.deviceModel.updateMany({
      where: { name: "iPhone 15 Pro Max" },
      data: { seriesPosition: 1, colors: ["Noir", "Bleu"] },
    });

    const response = await request(app).get(
      "/series?category=smartphones&brand=iphone",
    );
    expect(response.body.data[0]).toMatchObject({
      models: ["iPhone 15 Plus", "iPhone 15 Pro Max"],
      fallback: { color: "Noir" },
    });
  });

  it("n'affiche pas une série dont le seul produit est un brouillon", async () => {
    await fillSeries(prisma);
    // Le Galaxy Z Flip6 du catalogue de test est en brouillon, sur le modèle Galaxy S24 Ultra.
    const response = await request(app).get(
      "/series?category=smartphones&brand=samsung",
    );
    expect(response.body.data).toEqual([]);
  });

  it("garde une série où tout est épuisé, marquée épuisée et sans prix", async () => {
    await fillSeries(prisma);
    await prisma.productVariant.updateMany({
      where: { productId: catalog.phone.id },
      data: { stock: 0 },
    });

    const response = await request(app).get(
      "/series?category=smartphones&brand=iphone",
    );
    expect(response.body.data[0]).toMatchObject({
      slug: "iphone-15",
      soldOut: true,
      fromPrice: null,
    });
  });

});

// Sans marque (12/11) : toutes les marques de la catégorie en un appel, pour que la Boutique
// change de marque sur place, sans nouvel appel.
describe("GET /series sans marque : les séries groupées par marque", () => {
  it("rend les séries groupées par marque, dans l'ordre du back-office", async () => {
    await fillSeries(prisma);
    await prisma.product.updateMany({ where: { status: "draft" }, data: { status: "published" } });
    const grouped = await request(app).get("/series?category=smartphones");
    expect(grouped.status).toBe(200);
    expect(grouped.body.data.map((group: { brand: { slug: string } }) => group.brand.slug)).toEqual(["iphone", "samsung"]);
    expect(grouped.body.data[0].brand).toEqual({ name: "iPhone", slug: "iphone", logoUrl: "/brands/apple.svg" });
    const single = await request(app).get("/series?category=smartphones&brand=iphone");
    expect(grouped.body.data[0].series).toEqual(single.body.data);
  });

  it("une marque sans série en vente n'apparaît pas", async () => {
    await fillSeries(prisma);
    const response = await request(app).get("/series?category=smartphones");
    expect(response.body.data.map((group: { brand: { slug: string } }) => group.brand.slug)).toEqual(["iphone"]);
  });

  it("avec brand, la réponse ne change pas", async () => {
    await fillSeries(prisma);
    const response = await request(app).get("/series?category=smartphones&brand=iphone");
    expect(response.body.data[0]).toMatchObject({ slug: "iphone-15", models: ["iPhone 15 Pro Max"] });
  });
});

describe("GET /series/:category/:brand/:serie : l'affiche", () => {
  it("donne les modèles dans l'ordre, avec les caractéristiques téléphone dont le connecteur, leurs couleurs et leurs prix", async () => {
    const { model, product } = await addIphone15();
    await fillSeries(prisma);
    // Les couleurs de l'iPhone 15 dans le monde : Jaune et Bleu ne sont pas en boutique,
    // Rose est épuisé, Vert n'est qu'une affaire. Toutes s'affichent, dans cet ordre.
    await prisma.deviceModel.update({
      where: { id: model.id },
      data: { colors: ["Noir", "Bleu", "Vert", "Jaune", "Rose"] },
    });

    const response = await request(app).get(
      "/series/smartphones/iphone/iphone-15",
    );
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      name: "iPhone 15",
      slug: "iphone-15",
      category: { name: "Smartphones", slug: "smartphones" },
      brand: { name: "iPhone", slug: "iphone" },
    });
    const [proMax, iphone15] = response.body.data.models;
    expect(proMax).toMatchObject({
      name: "iPhone 15 Pro Max",
      productSlug: "iphone-15-pro-max",
      newFrom: 245000,
      dealFrom: 150000,
    });
    expect(iphone15).toEqual({
      name: "iPhone 15",
      productSlug: product.slug,
      image: null,
      specs: [
        ["Écran", "6,1 pouces"],
        ["Puce", "A16 Bionic"],
        ["Appareil photo", "48 Mpx"],
        ["Batterie", "3 349 mAh"],
        ["Connecteur", "USB-C"],
      ],
      colors: ["Noir", "Bleu", "Vert", "Jaune", "Rose"],
      newFrom: 165000,
      dealFrom: 120000,
      soldOut: false,
      onSale: true,
      posterColor: "Noir",
    });
  });

  it("prend la lueur choisie par le gérant, même pour une couleur qui n'est pas en boutique", async () => {
    const { model } = await addIphone15();
    await fillSeries(prisma);
    // Jaune : aucune variante jaune en boutique, mais c'est une couleur de l'iPhone 15.
    await prisma.deviceModel.update({
      where: { id: model.id },
      data: { colors: ["Noir", "Jaune"], posterColor: "Jaune" },
    });

    const response = await request(app).get(
      "/series/smartphones/iphone/iphone-15",
    );
    expect(response.body.data.models[1].posterColor).toBe("Jaune");
  });

  // Le choix de la couleur d'un appareil repris ou à réparer montre ces photos (30/12).
  it("donne la photo de chaque couleur officielle, et rien pour les autres", async () => {
    const { model } = await addIphone15();
    await fillSeries(prisma);
    await prisma.deviceModel.update({ where: { id: model.id }, data: { colors: ["Noir", "Bleu"] } });
    for (const color of ["Bleu", "Corail"]) {
      await prisma.modelColorPhoto.create({ data: { deviceModelId: model.id, color, url: `https://x/${color}.webp` } });
    }

    const response = await request(app).get("/series/smartphones/iphone/iphone-15");
    expect(response.body.data.models[1].colorPhotos).toEqual({ Bleu: "https://x/Bleu.webp" });
  });

  it("remplace une lueur qui n'est plus une couleur du modèle par la première couleur officielle", async () => {
    const { model } = await addIphone15();
    await fillSeries(prisma);
    await prisma.deviceModel.update({
      where: { id: model.id },
      data: { colors: ["Noir", "Jaune"], posterColor: "Burgundy" },
    });

    const response = await request(app).get(
      "/series/smartphones/iphone/iphone-15",
    );
    expect(response.body.data.models[1].posterColor).toBe("Noir");
  });

  // Règle de Mehdi (05/11) : toute la série reste visible, comme les cartes Neuf et Affaire
  // barrées. Un modèle sans fiche publiée (aucune, ou un brouillon) est grisé, sans lien.
  it("montre aussi un modèle sans fiche publiée, à sa place dans l'ordre du Catalogue, grisé et sans prix", async () => {
    // Le Plus a ses couleurs officielles : elles s'affichent même sans fiche, ce sont des
    // faits du modèle, pas de la boutique.
    const plus = await prisma.deviceModel.create({
      data: {
        brand: "Apple",
        name: "iPhone 15 Plus",
        slug: "apple-iphone-15-plus",
        kind: "phone",
        releaseYear: 2023,
        colors: ["Rose", "Jaune"],
      },
    });
    const { model: iphone15, product } = await addIphone15();
    await prisma.product.update({
      where: { id: product.id },
      data: { status: "draft" },
    });
    await fillSeries(prisma);
    // L'ordre choisi dans le Catalogue : iPhone 15, iPhone 15 Plus, puis le Pro Max.
    await prisma.deviceModel.update({
      where: { id: iphone15.id },
      data: { seriesPosition: 0 },
    });
    await prisma.deviceModel.update({
      where: { id: plus.id },
      data: { seriesPosition: 1 },
    });
    await prisma.deviceModel.updateMany({
      where: { name: "iPhone 15 Pro Max" },
      data: { seriesPosition: 2 },
    });

    const response = await request(app).get(
      "/series/smartphones/iphone/iphone-15",
    );
    const models = response.body.data.models;
    expect(models.map((m: { name: string }) => m.name)).toEqual([
      "iPhone 15",
      "iPhone 15 Plus",
      "iPhone 15 Pro Max",
    ]);
    const notOnSale = {
      productSlug: null,
      image: null,
      specs: [],
      colors: [],
      newFrom: null,
      dealFrom: null,
      soldOut: true,
      onSale: false,
      posterColor: null,
    };
    // Le brouillon ne montre rien de sa fiche : ni photo, ni prix, ni lien.
    expect(models[0]).toEqual({ name: "iPhone 15", ...notOnSale });
    expect(models[1]).toEqual({
      name: "iPhone 15 Plus",
      ...notOnSale,
      colors: ["Rose", "Jaune"],
      posterColor: "Rose",
    });
    expect(models[2]).toMatchObject({
      name: "iPhone 15 Pro Max",
      onSale: true,
      soldOut: false,
    });
  });

  it("répond 404 pour une série dont aucun modèle n'est en vente", async () => {
    await fillSeries(prisma);
    // Le Galaxy Z Flip6 du catalogue de test est en brouillon : sa série n'a rien en vente.
    const series = await prisma.series.findFirstOrThrow({
      where: { brand: { slug: "samsung" } },
    });
    const response = await request(app).get(
      `/series/smartphones/samsung/${series.slug}`,
    );
    expect(response.status).toBe(404);
  });

  it("répond 404 pour une série inconnue", async () => {
    const response = await request(app).get(
      "/series/smartphones/iphone/inconnue",
    );
    expect(response.status).toBe(404);
  });
});

describe("GET /products/:slug, la série du produit", () => {
  it("donne la série pour le fil d'Ariane", async () => {
    await fillSeries(prisma);
    const response = await request(app).get("/products/iphone-15-pro-max");
    expect(response.body.data.series).toEqual({
      name: "iPhone 15",
      slug: "iphone-15",
    });
  });

  it("donne null pour un produit sans série", async () => {
    const response = await request(app).get("/products/chargeur-usb-c-20-w");
    expect(response.body.data.series).toBeNull();
  });
});

// La recherche par usage et budget (24/12) : elle juge chaque appareil, pas sa série. Une série qui a un PC gaming cher et un PC
// de bureau pas cher ne doit pas répondre à « gaming pas cher ».
describe("les appareils d'une série", () => {
  it("chacun dit son usage et ses offres en stock, de la moins chère à la plus chère", async () => {
    const { model, product } = await addIphone15();
    // Le nom de la carte est celui du produit, comme partout ailleurs dans la boutique, pas celui du modèle.
    await prisma.product.update({ where: { id: product.id }, data: { name: "Apple iPhone 15", specs: { Usage: "Gaming" } } });
    await prisma.modelColorPhoto.create({ data: { deviceModelId: model.id, color: "Noir", url: "https://x/noir.webp" } });
    await prisma.productVariant.update({ where: { reference: "IP15-R-VERT" }, data: { grade: 9, replacedParts: ["Écran", "Batterie"], defects: [], withBox: true } });
    await fillSeries(prisma);
    const list = await request(app).get("/series?category=smartphones&brand=iphone").expect(200);
    const device = list.body.data[0].devices.find((one: { name: string }) => one.name === "Apple iPhone 15");
    expect(device).toMatchObject({ slug: product.slug, maker: "Apple", usage: "Gaming" });
    // De quoi faire sa carte : l'état d'une occasion, et toutes ses couleurs avec leur photo si elle existe.
    expect(device.offers).toEqual([
      { condition: "refurbished", price: 120000, reference: "IP15-R-VERT", options: { Couleur: "Vert" }, battery: 88, grade: 9, defects: 0, parts: 2, withBox: true },
      { condition: "new", price: 165000, reference: "IP15-NOIR", options: { Couleur: "Noir" } },
    ]);
    expect(device.colors).toEqual(expect.arrayContaining([{ name: "Noir", image: "https://x/noir.webp" }, { name: "Vert" }]));
  });

  it("dit aussi les couleurs du modèle qui ne sont pas en stock : la carte les barre", async () => {
    const { model, product } = await addIphone15();
    await prisma.deviceModel.update({ where: { id: model.id }, data: { colors: ["Rose", "Noir"] } });
    await prisma.productVariant.updateMany({ where: { productId: product.id, condition: "new" }, data: { stock: 0 } });
    await fillSeries(prisma);
    const list = await request(app).get("/series?category=smartphones&brand=iphone").expect(200);
    const device = list.body.data[0].devices.find((one: { slug: string }) => one.slug === product.slug);
    expect(device.offers).toHaveLength(1);
    // « Vert » est en stock mais absent du Catalogue : on ne le perd pas.
    expect(device.colors.map((color: { name: string }) => color.name)).toEqual(["Rose", "Noir", "Vert"]);
  });

  it("un appareil épuisé y est aussi, sans offre : la Boutique le montre « Pas disponible »", async () => {
    const { product } = await addIphone15();
    await prisma.productVariant.updateMany({ where: { productId: product.id }, data: { stock: 0 } });
    await fillSeries(prisma);
    const list = await request(app).get("/series?category=smartphones&brand=iphone").expect(200);
    const device = list.body.data[0].devices.find((one: { slug: string }) => one.slug === product.slug);
    expect(device.offers).toEqual([]);
  });

  it("un modèle dont la fiche est en brouillon n'y est pas", async () => {
    const { product } = await addIphone15();
    await prisma.product.update({ where: { id: product.id }, data: { status: "draft" } });
    await fillSeries(prisma);
    const list = await request(app).get("/series?category=smartphones&brand=iphone").expect(200);
    expect(list.body.data[0].devices.map((one: { slug: string }) => one.slug)).not.toContain(product.slug);
  });
});
