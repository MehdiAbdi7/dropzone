import { beforeEach, describe, expect, it } from "vitest";
import { prisma, type Tx } from "../src/config/db.js";
import type { OrderStatus } from "../src/generated/prisma/client.js";
import { parseStockList } from "../src/scripts/stock/parseList.js";
import { StockListError, writeStock } from "../src/scripts/stock/writeStock.js";
import { createCatalog, resetDb } from "./helpers.js";

const HEADER =
  "Catégorie;Marque;Modèle;Couleur;RAM;Stockage;Autres options (SIM, écran, processeur);État (neuf ou occasion);Note sur 10;Batterie (%);Pièces changées (origine ou compatible);Défauts;Ne fonctionne pas;Boîte (oui/non);Garantie (mois);Pays d'origine;Référence;IMEI ou N° de série (occasions seulement);Quantité;Prix de vente (DA);Prix d'achat (DA);Offert avec;Détails pour le client";
const list = (...lines: string[]) => parseStockList(`\uFEFF${[HEADER, ...lines].join("\r\n")}\r\n`);

const DEAL =
  'Smartphones;Apple;iPhone 15 Pro Max;Titane bleu;;256 Go;Une SIM, Cycles : 41;occasion;8;91 %;"Batterie (origine), Écran (compatible)";Rayures sur le cadre;Face ID ne fonctionne pas;oui;6;Europe;AFF-1;356938035643809;1;154 000 DA;120000;;Comme neuf';
const NEW = "Smartphones;Apple;iPhone 15 Pro Max;Titane noir;;256 Go;;neuf;;;;;;;12;;;;5;245000;;;";
const XIAOMI = "Smartphones;Xiaomi;Redmi 15;;8 Go;256 Go;Double SIM;occasion;;;;;;;;;;;3;36000;;;";
const ACCESSORY = "Accessoires;Apple;Chargeur 20 W;;;;;neuf;;;;;;;;;;;1;2500;;;";

describe("lecture de la liste du magasin", () => {
  it("lit une occasion complète", () => {
    const { rows, errors } = list(DEAL);
    expect(errors).toEqual([]);
    expect(rows[0]).toMatchObject({
      kind: "phone",
      maker: "Apple",
      condition: "refurbished",
      options: { Stockage: "256 Go", SIM: "Une SIM", "Cycle de charge": "41" },
      grade: 8,
      batteryHealth: 91,
      replacedParts: ["Batterie", "Écran"],
      compatibleParts: ["Écran"],
      withBox: true,
      price: 154000,
      purchasePrice: 120000,
    });
  });

  it("garde « 15,6 pouces » entier et ignore les lignes vides", () => {
    const { rows, errors } = list(";;;;;;;;;;;;;;;;;;;;;;", "PC portables;Dell;G15 5511;;16 Go;512 Go;Intel Core i5-11400H / RTX 3050 4 Go;occasion;;;;Fissure de 15,6 mm;;;;;;;;148000;;;");
    expect(errors).toEqual([]);
    expect(rows[0].options).toMatchObject({ Processeur: "Intel Core i5-11400H", "Carte graphique": "RTX 3050 4 Go" });
    expect(rows[0].defects).toEqual(["Fissure de 15,6 mm"]);
  });

  it.each([
    ["une pièce sans provenance", DEAL.replace("Batterie (origine)", "Batterie"), "préciser"],
    ["un prix illisible", DEAL.replace("154 000 DA", "à voir"), "Prix de vente"],
    ["un IMEI pour plusieurs occasions", DEAL.replace(";1;154", ";3;154"), "un seul appareil"],
    ["un neuf avec une batterie", NEW.replace(";neuf;;;", ";neuf;;90;"), "neuf scellé"],
    ["un accessoire", ACCESSORY, "Catégorie"],
    ["une option inconnue", XIAOMI.replace("Double SIM", "Truc"), "Option non reconnue"],
  ])("refuse %s, avec son numéro de ligne", (_name, line, message) => {
    const { rows, errors } = list(line);
    expect(rows).toEqual([]);
    expect(errors[0].line).toBe(2);
    expect(errors.map((error) => error.message).join()).toContain(message);
  });

  it("refuse deux lignes avec la même référence", () => {
    expect(list(DEAL, DEAL.replace("356938035643809", "")).errors[0]).toMatchObject({ line: 3 });
  });

  it("dit quelle colonne manque", () => {
    expect(() => parseStockList("Catégorie;Marque\nSmartphones;Apple")).toThrow("Modèle");
  });
});

describe("écriture du stock", () => {
  let catalog: Awaited<ReturnType<typeof createCatalog>>;
  beforeEach(async () => {
    await resetDb();
    catalog = await createCatalog();
  });
  const sell = (reference: string, status: OrderStatus, db: Tx = prisma) =>
    db.order.create({
      data: {
        fullName: "Sara Benali",
        phone: "0770112233",
        wilaya: "Alger",
        commune: "Hydra",
        address: "1 rue des Tests",
        dailyNumber: 1,
        businessDate: new Date("2026-12-25"),
        subtotal: 185000,
        shippingFee: 0,
        total: 185000,
        status,
        items: { create: [{ productId: catalog.phone.id, reference, name: "iPhone 15 Pro Max", condition: "refurbished", unitPrice: 185000, quantity: 1 }] },
      },
    });
  const write = (lines: string[], replace: boolean) => prisma.$transaction((tx) => writeStock(tx, list(...lines).rows, { replace }));

  it("remplace les appareils sans toucher aux accessoires ni à la fiche existante", async () => {
    const before = await prisma.product.findUniqueOrThrow({ where: { id: catalog.phone.id } });
    const accessories = await prisma.productVariant.findMany({ where: { product: { category: { kind: "accessory" } } }, orderBy: { id: "asc" } });
    await prisma.productVariant.update({
      where: { reference: "IP-R-DEAL" },
      data: { media: { create: [{ kind: "photo", url: "https://x/y.webp", publicId: "essai/y" }] } },
    });

    const report = await write([DEAL, NEW], true);

    expect(report.removed.phone).toBe(5);
    expect(await prisma.productVariant.findMany({ where: { product: { category: { kind: "accessory" } } }, orderBy: { id: "asc" } })).toEqual(accessories);
    const after = await prisma.product.findUniqueOrThrow({ where: { id: catalog.phone.id }, include: { variants: { orderBy: { id: "asc" } } } });
    expect(after).toMatchObject({ name: before.name, description: before.description, specs: before.specs, slug: before.slug, minPrice: 154000, newPrice: 245000 });
    expect(after.variants).toHaveLength(2);
    expect(after.variants[0]).toMatchObject({ reference: "AFF-1", serialNumber: "356938035643809", compatibleParts: ["Écran"], withBox: true, stock: 1 });
    expect(after.variants[1]).toMatchObject({ condition: "new", stock: 5, withBox: null });
    // Le fichier de la photo supprimée attend le balayage de l'API.
    expect(await prisma.mediaOrphan.findMany({ select: { publicId: true } })).toEqual([{ publicId: "essai/y" }]);
  });

  it("ajoute au stock sans rien supprimer quand on ne remplace pas", async () => {
    const count = await prisma.productVariant.count();
    await write([DEAL], false);
    expect(await prisma.productVariant.count()).toBe(count + 1);
  });

  it("crée un modèle absent avec sa marque, sa série, ses couleurs et sa fiche ; trois occasions sont trois variantes", async () => {
    const report = await write([XIAOMI], false);
    expect(report.newModels).toEqual(["Xiaomi Redmi 15"]);
    const model = await prisma.deviceModel.findUniqueOrThrow({
      where: { slug: "xiaomi-redmi-15" },
      include: { series: true, products: { include: { brand: true, variants: true } } },
    });
    expect(model.colors).toEqual(["Midnight Black", "Titan Gray", "Sandy Purple"]);
    expect(model.series?.name).toBe("Redmi 15");
    expect(model.products[0]).toMatchObject({ minPrice: 36000, status: "published", brand: { name: "Xiaomi", logoUrl: "/brands/xiaomi.svg" } });
    expect(model.products[0].specs).toMatchObject({ Puce: "Snapdragon 685" });
    expect(model.products[0].variants.map((variant) => variant.stock)).toEqual([1, 1, 1]);
    expect(new Set(model.products[0].variants.map((variant) => variant.reference)).size).toBe(3);
    expect(model.products[0].variants[0]).toMatchObject({ purchasePrice: 26500, warrantyMonths: 6, options: { Couleur: "Midnight Black" } });
    expect(report.assumed[0].message).toContain("couleur non précisée");
  });

  it("n'écrit rien si un modèle est inconnu ou une référence déjà prise", async () => {
    const before = await prisma.productVariant.findMany({ orderBy: { id: "asc" } });
    const bad = [XIAOMI, XIAOMI.replace("Redmi 15", "Redmi Inconnu"), DEAL.replace("AFF-1", "CHG-20W")];
    await expect(write(bad, true)).rejects.toThrow(StockListError);
    expect(await prisma.productVariant.findMany({ orderBy: { id: "asc" } })).toEqual(before);
    expect(await prisma.deviceModel.count({ where: { brand: "Xiaomi" } })).toBe(0);
  });

  it("refuse de supprimer un appareil d'une commande en cours", async () => {
    await sell("IP-R-DEAL", "confirmed");
    await expect(write([DEAL], true)).rejects.toThrow("IP-R-DEAL");
    expect(await prisma.productVariant.count({ where: { reference: "IP-R-DEAL" } })).toBe(1);
  });

  it("attend la commande qu'un client passe pendant l'import, et garde son appareil", async () => {
    let importing: Promise<unknown> = Promise.resolve();
    await prisma.$transaction(async (tx) => {
      await tx.productVariant.update({ where: { reference: "IP-R-DEAL" }, data: { stock: 0 } });
      importing = write([DEAL], true).then(
        () => "écrit",
        (error: Error) => error.message,
      );
      await new Promise((resolve) => setTimeout(resolve, 700));
      await sell("IP-R-DEAL", "pending", tx);
    });
    expect(await importing).toContain("IP-R-DEAL");
    expect(await prisma.productVariant.count({ where: { reference: "IP-R-DEAL" } })).toBe(1);
  });

  it("ne remet pas en stock un appareil vendu au comptoir pendant l'import", async () => {
    let importing: Promise<unknown> = Promise.resolve();
    await prisma.$transaction(async (tx) => {
      await tx.productVariant.update({ where: { reference: "IP-R-DEAL" }, data: { stock: 0 } });
      importing = write([DEAL.replace("AFF-1", "IP-R-DEAL")], true).then(
        () => "écrit",
        (error: Error) => error.message,
      );
      await new Promise((resolve) => setTimeout(resolve, 700));
      await sell("IP-R-DEAL", "picked_up", tx);
    });
    expect(await importing).toContain("déjà vendu");
    expect(await prisma.productVariant.count({ where: { reference: "IP-R-DEAL" } })).toBe(1);
  });

  it("ne redonne jamais la référence d'un appareil vendu, même effacé du stock", async () => {
    await sell("SMART0500", "collected");
    await sell("AFF-1", "picked_up");
    await expect(write([DEAL], true)).rejects.toThrow("déjà vendu");
    const report = await write([NEW], true);
    expect(report.created[0].reference).toBe("SMART0501");
  });

  it("reprend la référence d'une commande annulée : l'appareil est toujours là", async () => {
    await sell("AFF-1", "cancelled");
    expect((await write([DEAL], true)).created[0].reference).toBe("AFF-1");
  });
});
