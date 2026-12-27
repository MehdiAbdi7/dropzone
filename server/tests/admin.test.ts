import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/config/db.js";
import { createCatalog, loginAs, previewThenOrder, resetDb } from "./helpers.js";

let catalog: Awaited<ReturnType<typeof createCatalog>>;
let admin: Awaited<ReturnType<typeof loginAs>>["agent"];

const stockOf = async (reference: string) =>
  (await prisma.productVariant.findUniqueOrThrow({ where: { reference } })).stock;

beforeEach(async () => {
  await resetDb();
  catalog = await createCatalog();
  ({ agent: admin } = await loginAs("admin"));
});

describe("Protection de /admin", () => {
  it("répond 401 sans connexion et 403 pour un client", async () => {
    expect((await request(app).get("/admin/stats")).status).toBe(401);
    const { agent } = await loginAs("customer");
    expect((await agent.get("/admin/stats")).status).toBe(403);
  });
});

describe("Produits", () => {
  const refurbished = {
    reference: "S24U-R-001",
    options: { Stockage: "256 Go", Couleur: "Noir" },
    price: 169000,
    stock: 1,
    condition: "refurbished",
    grade: 9,
    batteryHealth: 94,
    defects: ["Rayures légères sur l'écran"],
    withBox: false,
    warrantyMonths: 6,
  };

  const body = () => ({
    name: "Samsung Galaxy S24 Ultra",
    description: "Titane et S Pen",
    categoryId: catalog.phones.id,
    deviceModelId: catalog.galaxy.id,
    specs: { Écran: "6,8 pouces" },
    status: "published",
    variants: [
      { reference: "S24U-256", options: { Stockage: "256 Go" }, price: 215000, stock: 3, warrantyMonths: 12 },
      { ...refurbished, gifts: [{ giftVariantId: catalog.chargerVariant.id }] },
    ],
  });

  it("crée un produit avec un neuf, un reconditionné et un article offert", async () => {
    const response = await admin.post("/admin/products").send(body());
    expect(response.status).toBe(201);
    const product = await request(app).get(`/products/${response.body.data.slug}`);
    expect(product.body.data.minPrice).toBe(169000);
    const adminListing = await admin.get("/admin/products").query({ q: "Samsung Galaxy S24 Ultra" });
    expect(adminListing.body.data[0].newPrice).toBe(215000);
    const variant = product.body.data.variants.find((v: { reference: string }) => v.reference === "S24U-R-001");
    expect(variant).toMatchObject({ grade: 9, batteryHealth: 94, defects: ["Rayures légères sur l'écran"] });
    expect(variant.gifts[0].reference).toBe("CHG-20W");
  });

  it("refuse un reconditionné dans les accessoires", async () => {
    const response = await admin.post("/admin/products").send({
      ...body(),
      categoryId: catalog.accessories.id,
      deviceModelId: null,
      variants: [refurbished],
    });
    expect(response.status).toBe(400);
  });

  it("accepte plusieurs unités d'une même occasion en stock", async () => {
    const response = await admin
      .post("/admin/products")
      .send({ ...body(), variants: [{ ...refurbished, stock: 2 }] });
    expect(response.status).toBe(201);
    const detail = await admin.get(`/admin/products/${response.body.data.id}`);
    expect(detail.body.data.variants[0]).toMatchObject({ condition: "refurbished", stock: 2 });
  });

  it("refuse un téléphone comme article offert", async () => {
    const phoneVariant = await prisma.productVariant.findUniqueOrThrow({ where: { reference: "IP-NEW-256" } });
    const response = await admin.post("/admin/products").send({
      ...body(),
      variants: [{ ...refurbished, gifts: [{ giftVariantId: phoneVariant.id }] }],
    });
    expect(response.status).toBe(400);
  });

  const sealed = { reference: "S24U-256", options: { Stockage: "256 Go" }, price: 215000, stock: 3, warrantyMonths: 12 };

  it("accepte un article offert sur un neuf scellé", async () => {
    const response = await admin.post("/admin/products").send({
      ...body(),
      variants: [{ ...sealed, gifts: [{ giftVariantId: catalog.chargerVariant.id }] }],
    });
    expect(response.status).toBe(201);
  });

  it("refuse des détails sur un neuf scellé", async () => {
    const response = await admin.post("/admin/products").send({
      ...body(),
      variants: [{ ...sealed, details: "Sans boîte" }],
    });
    expect(response.status).toBe(400);
  });

  it("refuse une occasion sans dire si elle a sa boîte", async () => {
    const response = await admin.post("/admin/products").send({
      ...body(),
      variants: [{ ...refurbished, withBox: null }],
    });
    expect(response.status).toBe(400);
  });

  // Deux occasions importées sans boîte précisée (15/12) : exiger les deux d'un coup empêchait d'en corriger une seule.
  it("laisse corriger la boîte d'une occasion pendant qu'une autre reste non précisée, sans permettre d'en effacer une", async () => {
    const two = [refurbished, { ...refurbished, reference: "S24U-R-002" }];
    const created = await admin.post("/admin/products").send({ ...body(), variants: two }).expect(201);
    const id = created.body.data.id as number;
    await prisma.productVariant.updateMany({ where: { productId: id }, data: { withBox: null } });
    const [first, second] = await prisma.productVariant.findMany({ where: { productId: id }, orderBy: { reference: "asc" } });
    const send = (a: boolean | null, b: boolean | null) =>
      admin.patch(`/admin/products/${id}`).send({ ...body(), variants: [{ ...two[0], id: first.id, withBox: a }, { ...two[1], id: second.id, withBox: b }] });

    expect((await send(false, null)).status).toBe(200);
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: first.id } })).withBox).toBe(false);
    const refused = await send(null, null);
    expect(refused.status).toBe(400);
    expect(refused.body.error.message).toContain("S24U-R-001");
  });

  it("refuse une pièce compatible qui n'a pas été changée", async () => {
    const response = await admin.post("/admin/products").send({
      ...body(),
      variants: [{ ...refurbished, replacedParts: ["Batterie"], compatibleParts: ["Caméra"] }],
    });
    expect(response.status).toBe(400);
  });

  it("range la boîte, les pièces compatibles et les détails d'une occasion (détails vides = aucun)", async () => {
    const created = await admin.post("/admin/products").send({
      ...body(),
      variants: [
        sealed,
        { ...refurbished, withBox: true, replacedParts: ["Écran", "Batterie"], compatibleParts: ["Écran"], details: "   " },
      ],
    });
    expect(created.status).toBe(201);
    const detail = await admin.get(`/admin/products/${created.body.data.id}`);
    const byReference = (reference: string) => detail.body.data.variants.find((v: { reference: string }) => v.reference === reference);
    expect(byReference("S24U-R-001")).toMatchObject({ withBox: true, compatibleParts: ["Écran"], details: null });
    expect(byReference("S24U-256")).toMatchObject({ withBox: null, compatibleParts: [], details: null });
  });

  it("refuse un modèle qui n'est pas de la bonne sorte", async () => {
    const watch = await prisma.deviceModel.create({
      data: { brand: "Apple", name: "Apple Watch Series 9", slug: "apple-watch-series-9", kind: "watch" },
    });
    const response = await admin.post("/admin/products").send({ ...body(), deviceModelId: watch.id });
    expect(response.status).toBe(400);
  });

  it("modifie les variantes : retire, ajoute, remplace les cadeaux, recalcule minPrice", async () => {
    const created = await admin.post("/admin/products").send(body());
    const id = created.body.data.id;
    const detail = await admin.get(`/admin/products/${id}`);
    const kept = detail.body.data.variants.find((v: { reference: string }) => v.reference === "S24U-256");

    const response = await admin.patch(`/admin/products/${id}`).send({
      ...body(),
      variants: [
        // Le stock ne baisse qu'en disant quel appareil on retire (27/12).
        { id: kept.id, reference: "S24U-256", options: { Stockage: "256 Go" }, price: 209000, stock: 2, warrantyMonths: 12, removedReferences: [kept.units[2].reference] },
        { reference: "S24U-512", options: { Stockage: "512 Go" }, price: 245000, stock: 1, warrantyMonths: 12 },
      ],
    });
    expect(response.status).toBe(200);
    const after = await admin.get(`/admin/products/${id}`);
    expect(after.body.data.variants.map((v: { reference: string }) => v.reference)).toEqual(["S24U-256", "S24U-512"]);
    expect(after.body.data.minPrice).toBe(209000);
    expect(after.body.data.slug).toBe(created.body.data.slug);
  });

  it("échange les référence de deux variantes du même produit sans erreur (même couleur, deux stockages)", async () => {
    const created = await admin.post("/admin/products").send({
      ...body(),
      variants: [
        { reference: "S24U-256-NOIR", options: { Stockage: "256 Go", Couleur: "Noir" }, price: 215000, stock: 3, warrantyMonths: 12 },
        { reference: "S24U-512-NOIR", options: { Stockage: "512 Go", Couleur: "Noir" }, price: 245000, stock: 2, warrantyMonths: 12 },
      ],
    });
    const id = created.body.data.id;
    const [first, second] = (await admin.get(`/admin/products/${id}`)).body.data.variants;
    const response = await admin.patch(`/admin/products/${id}`).send({
      ...body(),
      variants: [
        { id: first.id, reference: second.reference, options: first.options, price: 215000, stock: 3, warrantyMonths: 12 },
        { id: second.id, reference: first.reference, options: second.options, price: 245000, stock: 2, warrantyMonths: 12 },
      ],
    });
    expect(response.status).toBe(200);
    const after = (await admin.get(`/admin/products/${id}`)).body.data.variants;
    expect(after.find((v: { id: number }) => v.id === first.id).reference).toBe("S24U-512-NOIR");
    expect(after.find((v: { id: number }) => v.id === second.id).reference).toBe("S24U-256-NOIR");
  });

  it("renomme la référence d'une variante, et refuse une référence prise par un autre produit avec un message clair", async () => {
    const created = await admin.post("/admin/products").send({
      ...body(),
      variants: [{ reference: "S24U-256", options: { Stockage: "256 Go" }, price: 215000, stock: 3, warrantyMonths: 12 }],
    });
    const id = created.body.data.id;
    const variant = (await admin.get(`/admin/products/${id}`)).body.data.variants[0];
    const renamed = await admin.patch(`/admin/products/${id}`).send({
      ...body(),
      variants: [{ id: variant.id, reference: "S24U-256-NOUVEAU", options: variant.options, price: 215000, stock: 3, warrantyMonths: 12 }],
    });
    expect(renamed.status).toBe(200);
    expect((await admin.get(`/admin/products/${id}`)).body.data.variants[0].reference).toBe("S24U-256-NOUVEAU");
    const taken = await admin.patch(`/admin/products/${id}`).send({
      ...body(),
      variants: [{ id: variant.id, reference: "IP-R-WIFI", options: variant.options, price: 215000, stock: 3, warrantyMonths: 12 }],
    });
    expect(taken.status).toBe(409);
    expect(taken.body.error.message).toBe("La référence IP-R-WIFI est déjà utilisée");
  });

  // ---------- Le vrai catalogue : garantie, origine, référence ----------

  it("crée une occasion sans note ni batterie, avec sa garantie, son origine et sa référence", async () => {
    const created = await admin.post("/admin/products").send({
      ...body(),
      variants: [{ ...refurbished, grade: null, batteryHealth: null, origin: "Europe", reference: "51057" }],
    });
    expect(created.status).toBe(201);
    const detail = await admin.get(`/admin/products/${created.body.data.id}`);
    expect(detail.body.data.variants[0]).toMatchObject({
      grade: null,
      batteryHealth: null,
      warrantyMonths: 6,
      origin: "Europe",
      reference: "51057",
    });
  });

  it("range une origine vide comme absente, et donne le numéro suivant de la famille à une référence laissée vide", async () => {
    const created = await admin.post("/admin/products").send({
      ...body(),
      variants: [
        { ...refurbished, origin: "", reference: "" },
        { ...refurbished, reference: "", options: { Stockage: "512 Go" } },
      ],
    });
    expect(created.status).toBe(201);
    const detail = await admin.get(`/admin/products/${created.body.data.id}`);
    expect(detail.body.data.variants[0]).toMatchObject({ origin: null });
    const given = detail.body.data.variants.map((variant: { reference: string }) => variant.reference);
    expect(given).toEqual(["SMART0001", "SMART0002"]);
  });

  it("une référence laissée vide à l'enregistrement garde celle que la variante avait déjà", async () => {
    const created = await admin.post("/admin/products").send({ ...body(), variants: [{ ...refurbished, reference: "S24U-R-001" }] });
    const id = created.body.data.id;
    const variant = (await admin.get(`/admin/products/${id}`)).body.data.variants[0];
    const saved = await admin.patch(`/admin/products/${id}`).send({ ...body(), variants: [{ ...refurbished, id: variant.id, reference: "", price: 150000 }] });
    expect(saved.status).toBe(200);
    expect((await admin.get(`/admin/products/${id}`)).body.data.variants[0]).toMatchObject({ reference: "S24U-R-001", price: 150000 });
  });

  // Un modèle n'a qu'une fiche produit : pour créer un second produit, il faut un second modèle de téléphone.
  const otherPhone = () =>
    prisma.deviceModel.create({ data: { brand: "Apple", name: "iPhone 14", slug: "iphone-14", kind: catalog.galaxy.kind } });

  // ---------- L'IMEI ou le numéro de série d'une occasion (11/12) ----------

  it("enregistre l'IMEI d'une occasion en majuscules, sans espaces ni tirets, et le range en null s'il est vide", async () => {
    const created = await admin.post("/admin/products").send({
      ...body(),
      variants: [{ ...refurbished, serialNumber: " 35-693803 5643809 " }],
    });
    expect(created.status).toBe(201);
    const detail = await admin.get(`/admin/products/${created.body.data.id}`);
    expect(detail.body.data.variants[0].serialNumber).toBe("356938035643809");

    const empty = await admin.post("/admin/products").send({ ...body(), name: "Autre", deviceModelId: (await otherPhone()).id, variants: [{ ...refurbished, reference: "IP-R-VIDE", serialNumber: "" }] });
    expect(empty.status).toBe(201);
    expect((await admin.get(`/admin/products/${empty.body.data.id}`)).body.data.variants[0].serialNumber).toBeNull();
  });

  it("refuse un IMEI sur un neuf scellé et un numéro trop court", async () => {
    const onNew = await admin.post("/admin/products").send({
      ...body(),
      variants: [{ reference: "S24U-256", options: { Stockage: "256 Go" }, price: 215000, stock: 3, warrantyMonths: 12, serialNumber: "356938035643809" }],
    });
    expect(onNew.status).toBe(400);
    const short = await admin.post("/admin/products").send({ ...body(), variants: [{ ...refurbished, serialNumber: "12" }] });
    expect(short.status).toBe(400);
  });

  it("refuse un IMEI déjà celui d'un autre appareil, avec un message clair", async () => {
    const first = await admin.post("/admin/products").send({ ...body(), variants: [{ ...refurbished, serialNumber: "356938035643809" }] });
    expect(first.status).toBe(201);
    const second = await admin
      .post("/admin/products")
      .send({ ...body(), name: "Autre iPhone", deviceModelId: (await otherPhone()).id, variants: [{ ...refurbished, reference: "IP-R-AUTRE", serialNumber: "356938035643809" }] });
    expect(second.status).toBe(409);
    expect(second.body.error.message).toBe("Le numéro 356938035643809 est déjà celui d'un autre appareil");
  });

  it("garde l'IMEI quand on échange les référence, et le retire quand on le vide", async () => {
    const created = await admin.post("/admin/products").send({ ...body(), variants: [{ ...refurbished, serialNumber: "356938035643809" }] });
    const id = created.body.data.id;
    const variant = (await admin.get(`/admin/products/${id}`)).body.data.variants[0];
    const renamed = await admin.patch(`/admin/products/${id}`).send({ ...body(), variants: [{ ...refurbished, id: variant.id, reference: "IP-R-RENOMME", serialNumber: "356938035643809" }] });
    expect(renamed.status).toBe(200);
    expect((await admin.get(`/admin/products/${id}`)).body.data.variants[0].serialNumber).toBe("356938035643809");
    const cleared = await admin.patch(`/admin/products/${id}`).send({ ...body(), variants: [{ ...refurbished, id: variant.id, reference: "IP-R-RENOMME", serialNumber: "" }] });
    expect(cleared.status).toBe(200);
    expect((await admin.get(`/admin/products/${id}`)).body.data.variants[0].serialNumber).toBeNull();
  });

  it("refuse un appareil sans garantie", async () => {
    const response = await admin
      .post("/admin/products")
      .send({ ...body(), variants: [{ ...refurbished, warrantyMonths: null }] });
    expect(response.status).toBe(400);
    expect(response.body.error.message).toBe("Indiquez la garantie de chaque appareil, en mois");
  });

  it("accepte un accessoire sans garantie", async () => {
    const response = await admin.post("/admin/products").send({
      ...body(),
      name: "Câble USB-C 1 m",
      categoryId: catalog.accessories.id,
      deviceModelId: null,
      variants: [{ reference: "CBL-1M", price: 900, stock: 4 }],
    });
    expect(response.status).toBe(201);
  });

  it("refuse deux variantes du même envoi avec la même référence", async () => {
    const response = await admin.post("/admin/products").send({
      ...body(),
      variants: [
        { ...refurbished, reference: "51057" },
        { ...refurbished, reference: "51057" },
      ],
    });
    expect(response.status).toBe(400);
    expect(JSON.stringify(response.body.error)).toContain("Deux variantes ont la même référence");
  });

  it("refuse une référence déjà prise par un autre produit, avec un message clair", async () => {
    await prisma.productVariant.update({ where: { reference: "IP-R-WIFI" }, data: { reference: "51057" } });
    const response = await admin
      .post("/admin/products")
      .send({ ...body(), variants: [{ ...refurbished, reference: "51057" }] });
    expect(response.status).toBe(409);
    // Le message dit laquelle : un envoi peut porter plusieurs références.
    expect(response.body.error.message).toBe("La référence 51057 est déjà utilisée");
  });

  it("garde sa propre référence quand on modifie le produit", async () => {
    const created = await admin
      .post("/admin/products")
      .send({ ...body(), variants: [{ ...refurbished, reference: "51057" }] });
    const id = created.body.data.id;
    const detail = await admin.get(`/admin/products/${id}`);
    const variant = detail.body.data.variants[0];
    const response = await admin
      .patch(`/admin/products/${id}`)
      .send({ ...body(), variants: [{ ...refurbished, id: variant.id, reference: "51057", price: 160000 }] });
    expect(response.status).toBe(200);
  });

  it("cherche un produit par la référence d'une variante", async () => {
    await prisma.productVariant.update({ where: { reference: "IP-R-WIFI" }, data: { reference: "51057" } });
    const byNumber = await admin.get("/admin/products?q=51057");
    expect(byNumber.body.data.map((p: { name: string }) => p.name)).toEqual(["iPhone 15 Pro Max"]);
    const byCode = await admin.get("/admin/products?q=ip-r-deal");
    expect(byCode.body.data.map((p: { name: string }) => p.name)).toEqual(["iPhone 15 Pro Max"]);
  });

  it("liste les accessoires qu'on peut offrir", async () => {
    const response = await admin.get("/admin/gift-options");
    expect(response.body.data.map((v: { reference: string }) => v.reference).sort()).toEqual(["CHG-20W", "COQ-IP15PM"]);
  });

  // La page d'un type d'accessoires du Catalogue (06/11) : ses produits seulement.
  it("liste les produits d'une marque ou d'un type d'accessoires (?brand=)", async () => {
    const response = await admin.get(`/admin/products?brand=${catalog.ankerBrand.id}`);
    expect(response.status).toBe(200);
    expect(response.body.data.map((p: { name: string }) => p.name)).toEqual(["Chargeur USB-C 20 W"]);
  });

  it("filtre les produits par catégorie et les trie par nom ou par prix", async () => {
    const category = await admin.get("/admin/products?status=published&category=smartphones");
    expect(category.body.data.map((p: { name: string }) => p.name)).toEqual(["iPhone 15 Pro Max"]);
    const categoryAndBrand = await admin.get(
      `/admin/products?status=published&category=smartphones&brand=${catalog.iphoneBrand.id}`,
    );
    expect(categoryAndBrand.body.data.map((p: { name: string }) => p.name)).toEqual(["iPhone 15 Pro Max"]);

    const byName = await admin.get("/admin/products?status=published&sort=name-asc");
    expect(byName.body.data.map((p: { name: string }) => p.name)).toEqual([
      "Chargeur USB-C 20 W",
      "Coque antichoc iPhone 15 Pro Max",
      "iPhone 15 Pro Max",
    ]);

    const byPriceAsc = await admin.get("/admin/products?status=published&sort=price-asc");
    expect(byPriceAsc.body.data.map((p: { name: string }) => p.name)).toEqual([
      "Coque antichoc iPhone 15 Pro Max",
      "Chargeur USB-C 20 W",
      "iPhone 15 Pro Max",
    ]);
    expect(byPriceAsc.body.data.find((p: { name: string }) => p.name === "iPhone 15 Pro Max").newPrice).toBe(245000);
    const byPriceDesc = await admin.get("/admin/products?status=published&sort=price-desc");
    expect(byPriceDesc.body.data.map((p: { name: string }) => p.name)).toEqual([
      "iPhone 15 Pro Max",
      "Chargeur USB-C 20 W",
      "Coque antichoc iPhone 15 Pro Max",
    ]);
  });

  // 25/12, signalé par Mehdi : seul le prix du neuf comptait, un modèle vendu seulement en occasion finissait toujours dernier.
  it("trie par le prix affiché : occasion comprise, et celui de l'état choisi quand il y en a un", async () => {
    const phone = (name: string, prices: { new?: number; refurbished?: number }) =>
      prisma.product.create({
        data: {
          name,
          slug: name.toLowerCase().replaceAll(" ", "-"),
          description: "",
          categoryId: catalog.phones.id,
          status: "published",
          newPrice: prices.new ?? null,
          minPrice: Math.min(...Object.values(prices)),
          variants: {
            create: Object.entries(prices).map(([condition, price]) => ({ reference: `${name}-${condition}`, price, stock: 1, condition: condition as "new" | "refurbished" })),
          },
        },
      });
    await phone("Occasion chère", { refurbished: 329_000 });
    await phone("Occasion bon marché", { refurbished: 62_000 });
    await phone("Neuf moyen", { new: 200_000, refurbished: 190_000 });
    const names = async (query: string) =>
      (await admin.get(`/admin/products?category=smartphones&status=published&${query}`)).body.data.map((p: { name: string }) => p.name);

    // L'iPhone 15 Pro Max : 245 000 en neuf, dès 150 000 en occasion.
    expect(await names("sort=price-desc")).toEqual(["Occasion chère", "iPhone 15 Pro Max", "Neuf moyen", "Occasion bon marché"]);
    expect(await names("sort=price-asc")).toEqual(["Occasion bon marché", "iPhone 15 Pro Max", "Neuf moyen", "Occasion chère"]);
    expect(await names("sort=price-desc&condition=refurbished")).toEqual(["Occasion chère", "Neuf moyen", "iPhone 15 Pro Max", "Occasion bon marché"]);
    expect(await names("sort=price-asc&condition=new")).toEqual(["Neuf moyen", "iPhone 15 Pro Max"]);
    // Le tri se fait sur toute la liste, pas page par page.
    expect(await names("sort=price-desc&limit=2&page=2")).toEqual(["Neuf moyen", "Occasion bon marché"]);
  });
});

describe("Le tri par gamme du back-office (26/12)", () => {
  // Une série puis la suivante, et dans chacune du meilleur modèle au plus simple. Avec une seule série, le test ne voyait pas que
  // tous les Pro Max passaient avant tous les Pro (remarque de Mehdi).
  it("range série par série, le meilleur modèle d'abord, sans regarder le stock ni la date", async () => {
    for (const [number, releaseYear] of [[26, 2036], [27, 2037]]) {
      const series = await prisma.series.create({ data: { brandId: catalog.iphoneBrand.id, name: `iPhone ${number}`, slug: `iphone-${number}` } });
      for (const range of ["", " Pro Max", " Plus", " Pro"]) {
        const name = `iPhone ${number}${range}`;
        const slug = `gamme-${name.toLowerCase().replaceAll(" ", "-")}`;
        const model = await prisma.deviceModel.create({ data: { brand: "Apple", name, slug, kind: "phone", seriesId: series.id, releaseYear } });
        await prisma.product.create({ data: { name: `${name} (gamme)`, slug, categoryId: catalog.phones.id, brandId: catalog.iphoneBrand.id, deviceModelId: model.id, status: "draft", minPrice: 0, description: "" } });
      }
    }
    const names = (await admin.get("/admin/products?status=draft&sort=range")).body.data.map((p: { name: string }) => p.name).filter((name: string) => name.endsWith("(gamme)"));
    expect(names).toEqual([27, 26].flatMap((number) => [" Pro Max", " Pro", " Plus", ""].map((range) => `iPhone ${number}${range} (gamme)`)));
  });
});

describe("Modèles, listes et catégories", () => {
  it("ajoute un modèle, refuse le doublon, refuse la suppression d'un modèle utilisé", async () => {
    const s20 = { brand: "Samsung", name: "Galaxy S20+", kind: "phone", releaseYear: 2020 };
    const created = await admin.post("/admin/models").send(s20);
    expect(created.status).toBe(201);
    expect(created.body.data.slug).toBe("samsung-galaxy-s20-plus");
    const duplicate = await admin.post("/admin/models").send(s20);
    expect(duplicate.status).toBe(409);
    expect((await admin.delete(`/admin/models/${catalog.iphone.id}`)).status).toBe(409);
  });

  it("demande l'année de sortie d'un nouveau modèle", async () => {
    const model = { brand: "Apple", name: "iPhone 18 Pro", kind: "phone" };
    expect((await admin.post("/admin/models").send(model)).status).toBe(400);
    expect((await admin.post("/admin/models").send({ ...model, releaseYear: 1999 })).status).toBe(400);
    const created = await admin.post("/admin/models").send({ ...model, releaseYear: 2026 });
    expect(created.status).toBe(201);
    expect(created.body.data.releaseYear).toBe(2026);
  });

  it("corrige l'année de sortie d'un modèle", async () => {
    const updated = await admin.patch(`/admin/models/${catalog.iphone.id}`).send({ releaseYear: 2025 });
    expect(updated.status).toBe(200);
    const list = await admin.get("/admin/models");
    expect(list.body.data.find((model: { id: number }) => model.id === catalog.iphone.id).releaseYear).toBe(2025);
    expect((await admin.patch("/admin/models/999999").send({ releaseYear: 2025 })).status).toBe(404);
    expect((await admin.patch(`/admin/models/${catalog.iphone.id}`).send({ releaseYear: 1999 })).status).toBe(400);
  });

  it("range les valeurs des listes par groupe", async () => {
    await admin.post("/admin/choices").send({ group: "limitation", label: "Bypass" }).expect(201);
    const response = await admin.get("/admin/choices");
    expect(response.body.data.limitation).toEqual([expect.objectContaining({ label: "Bypass" })]);
    expect(response.body.data.storage).toEqual([]);
  });

  it("crée, renomme et supprime une liste personnalisée et ses valeurs", async () => {
    const created = await admin
      .post("/admin/choice-lists")
      .send({ name: "Fréquence d'écran", kinds: ["laptop"], multiple: true })
      .expect(201);
    const listId = created.body.data.id;
    expect(created.body.data).toMatchObject({ name: "Fréquence d'écran", kinds: ["laptop"], multiple: true, group: null });
    const value = await admin.post("/admin/choices").send({ listId, label: "120 Hz" }).expect(201);
    await prisma.productVariant.update({ where: { reference: "IP-NEW-256" }, data: { options: { "Fréquence d'écran": "120 Hz" } } });

    await admin.patch(`/admin/choice-lists/${listId}`).send({ name: "Rafraîchissement" }).expect(200);
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { reference: "IP-NEW-256" } })).options).toEqual({ Rafraîchissement: "120 Hz" });
    const response = await admin.get("/admin/choices");
    expect(response.body.data.values[`list:${listId}`]).toEqual([expect.objectContaining({ label: "120 Hz" })]);

    await admin.delete(`/admin/choice-lists/${listId}`).expect(204);
    expect(await prisma.choice.findUnique({ where: { id: value.body.data.id } })).toBeNull();
  });

  // Les produits recopient le nom d'une valeur (« Couleur: "Bordeaux" »), pas son id :
  // renommer la valeur doit renommer toutes ses copies, sinon les produits la perdent (10/11).
  it("renomme une couleur dans les variantes, les couleurs du modèle, la lueur et les photos", async () => {
    const color = await admin.post("/admin/choices").send({ group: "color", label: "Bordeaux", hex: "#6b1f2e" }).expect(201);
    await prisma.productVariant.update({
      where: { reference: "IP-NEW-256" },
      data: { options: { Stockage: "256 Go", Couleur: "Bordeaux" } },
    });
    await prisma.deviceModel.update({
      where: { id: catalog.iphone.id },
      data: { colors: ["Noir", "Bordeaux"], posterColor: "Bordeaux" },
    });
    await prisma.modelColorPhoto.create({ data: { deviceModelId: catalog.iphone.id, color: "Bordeaux", url: "https://x/b.webp" } });

    await admin.patch(`/admin/choices/${color.body.data.id}`).send({ label: "Burgundy" }).expect(200);

    expect((await prisma.productVariant.findUniqueOrThrow({ where: { reference: "IP-NEW-256" } })).options).toEqual({
      Stockage: "256 Go",
      Couleur: "Burgundy",
    });
    expect(await prisma.deviceModel.findUniqueOrThrow({ where: { id: catalog.iphone.id } })).toMatchObject({
      colors: ["Noir", "Burgundy"],
      posterColor: "Burgundy",
    });
    expect(await prisma.modelColorPhoto.count({ where: { deviceModelId: catalog.iphone.id, color: "Burgundy" } })).toBe(1);
    // Une commande est un fait passé : elle garde l'ancien nom.
  });

  it("renomme un défaut, une origine et la valeur d'une liste à choix multiples", async () => {
    const defect = await admin.post("/admin/choices").send({ group: "defect", label: "Rayure" }).expect(201);
    const origin = await admin.post("/admin/choices").send({ group: "origin", label: "Allemagne" }).expect(201);
    const list = await admin.post("/admin/choice-lists").send({ name: "Ports", kinds: ["phone"], multiple: true }).expect(201);
    const port = await admin.post("/admin/choices").send({ listId: list.body.data.id, label: "USB C" }).expect(201);
    await prisma.productVariant.update({
      where: { reference: "IP-R-DEAL" },
      data: { defects: ["Rayure", "Choc"], origin: "Allemagne", options: { Ports: ["USB C", "Jack"] } },
    });

    await admin.patch(`/admin/choices/${defect.body.data.id}`).send({ label: "Rayure légère" }).expect(200);
    await admin.patch(`/admin/choices/${origin.body.data.id}`).send({ label: "Europe" }).expect(200);
    await admin.patch(`/admin/choices/${port.body.data.id}`).send({ label: "USB-C" }).expect(200);

    expect(await prisma.productVariant.findUniqueOrThrow({ where: { reference: "IP-R-DEAL" } })).toMatchObject({
      defects: ["Rayure légère", "Choc"],
      origin: "Europe",
      options: { Ports: ["USB-C", "Jack"] },
    });
  });

  it("refuse de supprimer une catégorie qui a des produits", async () => {
    const response = await admin.delete(`/admin/categories/${catalog.phones.id}`);
    expect(response.status).toBe(409);
  });
});

describe("Commandes", () => {
  async function placeDealOrder() {
    await previewThenOrder([{ reference: "IP-R-DEAL", quantity: 1 }]).then((r) => expect(r.status).toBe(201));
    return prisma.order.findUniqueOrThrow({ where: { number: 1001 } });
  }

  it("annule une commande et rend le stock, cadeau compris, une seule fois", async () => {
    const order = await placeDealOrder();
    const [first, second] = await Promise.all([
      admin.patch(`/admin/orders/${order.id}/status`).send({ status: "cancelled" }),
      admin.patch(`/admin/orders/${order.id}/status`).send({ status: "cancelled" }),
    ]);
    expect([first.status, second.status].sort()).toEqual([200, 409]);
    expect(await stockOf("IP-R-DEAL")).toBe(1);
    expect(await stockOf("CHG-20W")).toBe(5);
  });

  it("donne pour chaque article sa photo, son pays et son écran", async () => {
    const variant = await prisma.productVariant.update({
      where: { reference: "IP-R-DEAL" },
      data: { origin: "Europe" },
    });
    await prisma.product.update({
      where: { id: variant.productId },
      data: { specs: { Écran: "6,7 pouces" }, images: { create: [{ url: "https://exemple.test/produit.jpg" }] } },
    });
    const order = await placeDealOrder();
    const response = await admin.get(`/admin/orders/${order.id}`);
    expect(response.body.data.items[0]).toMatchObject({
      reference: "IP-R-DEAL",
      image: "https://exemple.test/produit.jpg",
      origin: "Europe",
      screen: "6,7 pouces",
    });
  });

  it("refuse une transition interdite", async () => {
    const order = await placeDealOrder();
    const response = await admin.patch(`/admin/orders/${order.id}/status`).send({ status: "delivered" });
    expect(response.status).toBe(409);
  });

  it("suit le chemin normal jusqu'à la livraison", async () => {
    const order = await placeDealOrder();
    for (const status of ["confirmed", "shipped", "delivered"]) {
      const response = await admin.patch(`/admin/orders/${order.id}/status`).send({ status });
      expect(response.status).toBe(200);
    }
    // Livrée : l'argent n'est pas encore arrivé (lot 4), on peut l'encaisser ou la marquer retournée.
    expect((await admin.get(`/admin/orders/${order.id}`)).body.data.allowedTransitions).toEqual(["collected", "returned"]);
  });

  it("calcule le tableau de bord en SQL", async () => {
    await placeDealOrder();
    const response = await admin.get("/admin/stats");
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      // Une livraison ne compte comme vente qu'une fois son argent arrivé (lot 4, 17/11) : encore en
      // attente, elle n'est ni dans le chiffre du jour ni dans celui du mois.
      revenueToday: 0,
      revenueMonth: 0,
      ordersToday: 0,
      ordersByStatus: { pending: 1 },
      refurbishedAvailable: 1,
      // Les appareils commandés (hors annulations), pas les fiches à 0 : une affaire peut
      // avoir plusieurs exemplaires depuis le 10/11. Ici, l'unique affaire de la commande.
      refurbishedSold: 1,
    });
  });
});

// L'étape Couleur (05/11) : une couleur enregistrée sur un appareil devient une couleur de
// son modèle, et un modèle n'a qu'une fiche.
describe("Les couleurs du modèle suivent les exemplaires", () => {
  const product = (colors: string[]) => ({
    name: "Samsung Galaxy S24 Ultra",
    description: "Titane et S Pen",
    categoryId: catalog.phones.id,
    deviceModelId: catalog.galaxy.id,
    status: "published",
    variants: colors.map((color, index) => ({
      reference: `S24U-C${index}`,
      options: { Stockage: "256 Go", Couleur: color },
      price: 215000,
      stock: 1,
      warrantyMonths: 12,
    })),
  });
  const colorsOfGalaxy = async () =>
    (await prisma.deviceModel.findUniqueOrThrow({ where: { id: catalog.galaxy.id } })).colors;

  it("ajoute à la fin une couleur que le modèle n'a pas", async () => {
    await prisma.deviceModel.update({ where: { id: catalog.galaxy.id }, data: { colors: ["Noir", "Argent"] } });
    expect((await admin.post("/admin/products").send(product(["Bleu glacier"]))).status).toBe(201);
    expect(await colorsOfGalaxy()).toEqual(["Noir", "Argent", "Bleu glacier"]);
    // La couleur entre aussi dans la liste « Couleurs » du back-office.
    expect(await prisma.choice.count({ where: { group: "color", label: "Bleu glacier" } })).toBe(1);
  });

  it("ne double pas une couleur écrite autrement (casse, espace)", async () => {
    await prisma.deviceModel.update({ where: { id: catalog.galaxy.id }, data: { colors: ["Noir"] } });
    expect((await admin.post("/admin/products").send(product(["noir "]))).status).toBe(201);
    expect(await colorsOfGalaxy()).toEqual(["Noir"]);
  });

  it("donne sa première couleur à un modèle qui n'en avait pas", async () => {
    expect(await colorsOfGalaxy()).toEqual([]);
    expect((await admin.post("/admin/products").send(product(["Argent", "Argent"]))).status).toBe(201);
    expect(await colorsOfGalaxy()).toEqual(["Argent"]);
  });

  it("refuse une deuxième fiche pour le même modèle", async () => {
    expect((await admin.post("/admin/products").send(product(["Noir"]))).status).toBe(201);
    const again = product(["Noir"]);
    const second = await admin.post("/admin/products").send({ ...again, variants: [{ ...again.variants[0], reference: "S24U-BIS" }] });
    expect(second.status).toBe(409);
    expect(second.body.error.message).toBe("Ce modèle a déjà sa fiche produit");
  });

  it("ajoute aussi la couleur à la modification d'une fiche", async () => {
    const created = await admin.post("/admin/products").send(product(["Noir"]));
    const body = product(["Noir", "Violet titane"]);
    expect((await admin.patch(`/admin/products/${created.body.data.id}`).send(body)).status).toBe(200);
    expect(await colorsOfGalaxy()).toEqual(["Noir", "Violet titane"]);
  });
});
