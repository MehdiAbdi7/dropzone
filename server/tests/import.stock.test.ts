import { beforeEach, describe, expect, it } from "vitest";
import { prisma, type Tx } from "../src/config/db.js";
import type { OrderStatus } from "../src/generated/prisma/client.js";
import { parseStockList } from "../src/scripts/stock/parseList.js";
import { StockListError, writeStock } from "../src/scripts/stock/writeStock.js";
import { BOXES, DRAWN, placeOf } from "../src/scripts/stock/places.js";
import { ACCESSORY_SHEETS } from "../src/scripts/stock/newSheets.js";
import { takeVariantStock } from "../src/modules/products/variantUnits.js";
import { createCatalog, resetDb } from "./helpers.js";

const HEADER =
  "Catégorie;Marque;Modèle;Couleur;RAM;Stockage;Autres options (SIM, écran, processeur);État (neuf ou occasion);Note sur 10;Batterie (%);Pièces changées (origine ou compatible);Défauts;Ne fonctionne pas;Boîte (oui/non);Garantie (mois);Pays d'origine;Référence;IMEI ou N° de série (occasions seulement);Quantité;Prix de vente (DA);Prix d'achat (DA);Offert avec;Détails pour le client;Fourni avec;Compatible avec";
const list = (...lines: string[]) => parseStockList(`\uFEFF${[HEADER, ...lines].join("\r\n")}\r\n`);

const DEAL =
  'Smartphones;Apple;iPhone 15 Pro Max;Titane bleu;;256 Go;Une SIM, Cycles : 41;occasion;8;91 %;"Batterie (origine), Écran (compatible)";"Rayures sur le cadre, Éclat [dos bas gauche]";Face ID ne fonctionne pas;oui;6;Europe;AFF-1;356938035643809;1;154 000 DA;120000;;Comme neuf';
const NEW = "Smartphones;Apple;iPhone 15 Pro Max;Titane noir;;256 Go;;neuf;;;;;;;12;;;;5;245000;200000;;";
const XIAOMI = "Smartphones;Xiaomi;Redmi 15;Titan Gray;8Go;256 GB;Double SIM;occasion;;86 à 94 %;;;;non;6;;;;3;36000;26000;;";
const CHARGER = "Accessoires : Anker;;Chargeur USB-C 20 W;;;;;neuf;;;;;;;;;;;7;2800;1300;;";
const PC = "PC portables;Dell;G15 5511;Noir;16 Go;512 Go;Intel Core i7-11800H / RTX 3060 6 Go;occasion;;;;;;non;3;Europe;;;1;148000;110000;;";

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
    const { rows, errors } = list(";;;;;;;;;;;;;;;;;;;;;;", "PC portables;Dell;G15 5511;;16 Go;512 Go;Intel Core i5-11400H / RTX 3050 4 Go;occasion;;;;Fissure de 15,6 mm [capot haut, droite];;non;3;;;;;148000;110000;;");
    expect(errors).toEqual([]);
    expect(rows[0].options).toMatchObject({ Processeur: "Intel Core i5-11400H", "Carte graphique": "RTX 3050 4 Go" });
    expect(rows[0].defects).toEqual(["Fissure de 15,6 mm"]);
  });

  it.each([
    ["une pièce sans provenance", DEAL.replace("Batterie (origine)", "Batterie"), "préciser"],
    ["un prix illisible", DEAL.replace("154 000 DA", "à voir"), "Prix de vente"],
    ["un IMEI pour plusieurs occasions", DEAL.replace(";1;154", ";3;154"), "un seul appareil"],
    ["un neuf avec une batterie", NEW.replace(";neuf;;;", ";neuf;;90;"), "neuf scellé"],
    ["un accessoire sans type", CHARGER.replace(" : Anker", ""), "sans type"],
    ["un prix d'achat absent", DEAL.replace("120000", ""), "Prix d'achat"],
    ["une occasion sans boîte précisée", DEAL.replace(";oui;", ";;"), "boîte"],
    ["une batterie absente", DEAL.replace("91 %", ""), "Batterie"],
    ["un défaut que le dessin ne sait pas placer", DEAL.replace(" [dos bas gauche]", ""), "dire où"],
    ["un endroit incompris", DEAL.replace("dos bas gauche", "quelque part"), "Endroit non compris"],
    ["deux références pour trois appareils", XIAOMI.replace(";;;3;", ";A1 A2;;3;"), "une par appareil"],
    ["une option inconnue", XIAOMI.replace("Double SIM", "Truc"), "Option non reconnue"],
  ])("refuse %s, avec son numéro de ligne", (_name, line, message) => {
    const { rows, errors } = list(line);
    expect(rows).toEqual([]);
    expect(errors[0].line).toBe(2);
    expect(errors.map((error) => error.message).join()).toContain(message);
  });

  it.each([
    ["un téléphone neuf", NEW.replace(";12;", ";;"), 12],
    ["un téléphone d'occasion", XIAOMI.replace(";non;6;", ";non;;"), 6],
    ["un PC d'occasion", PC.replace(";non;3;", ";non;;"), 3],
    ["une tablette d'occasion", XIAOMI.replace("Smartphones", "Tablettes").replace(";non;6;", ";non;;"), 3],
    ["une durée écrite", NEW.replace(";12;", ";24;"), 24],
  ])("met la garantie du magasin : %s", (_name, line, months) => {
    const { rows, errors } = list(line);
    expect(errors).toEqual([]);
    expect(rows[0].warrantyMonths).toBe(months);
  });

  it("met la RAM du téléphone sans que la liste la donne, et refuse une valeur impossible", () => {
    const line = (ram: string) => `Smartphones;Apple;iPhone 13;Midnight;${ram};128 Go;;neuf;;;;;;;;;;;1;100000;80000;;`;
    expect(list(line("")).rows[0].options).toEqual({ RAM: "4 Go", Stockage: "128 Go" });
    expect(list(line("6")).rows).toEqual([]);
    expect(list(line("6 Go")).errors[0].message).toContain("ce modèle a 4 Go");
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
  const write = (lines: string[], replace: boolean) => prisma.$transaction((tx) => writeStock(tx, list(...lines), { replace }));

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

  it("crée un modèle absent avec sa marque, sa série, ses couleurs et sa fiche ; trois occasions identiques sont un lot", async () => {
    const report = await write([XIAOMI], false);
    expect(report.newModels).toEqual(["Redmi 15"]);
    const model = await prisma.deviceModel.findUniqueOrThrow({
      where: { slug: "redmi-15" },
      include: { series: true, products: { include: { brand: true, variants: { include: { units: true } } } } },
    });
    expect(model.colors).toEqual(["Midnight Black", "Titan Gray", "Sandy Purple"]);
    expect(model.series?.name).toBe("Redmi 15");
    expect(model.products[0]).toMatchObject({ minPrice: 36000, status: "published", brand: { name: "Redmi", logoUrl: "/brands/redmi.svg" } });
    expect(model.products[0].specs).toMatchObject({ Puce: "Snapdragon 685" });
    expect(model.products[0].variants).toHaveLength(1);
    expect(model.products[0].variants[0]).toMatchObject({
      stock: 3,
      batteryHealth: 86,
      batteryHealthMax: 94,
      purchasePrice: 26000,
      options: { RAM: "8 Go", Stockage: "256 Go", Couleur: "Titan Gray" },
    });
    expect(new Set(model.products[0].variants[0].units.map((unit) => unit.reference)).size).toBe(3);
  });

  it("n'écrit rien si un modèle est inconnu ou une référence déjà prise", async () => {
    const before = await prisma.productVariant.findMany({ orderBy: { id: "asc" } });
    const bad = [XIAOMI, XIAOMI.replace("Redmi 15", "Redmi Inconnu"), DEAL.replace("AFF-1", "CHG-20W")];
    await expect(write(bad, true)).rejects.toThrow(StockListError);
    expect(await prisma.productVariant.findMany({ orderBy: { id: "asc" } })).toEqual(before);
    expect(await prisma.deviceModel.count({ where: { brand: "Redmi" } })).toBe(0);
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

describe("les règles de la liste du 01/01", () => {
  let catalog: Awaited<ReturnType<typeof createCatalog>>;
  beforeEach(async () => {
    await resetDb();
    catalog = await createCatalog();
  });
  const write = (...lines: string[]) => {
    const parsed = list(...lines);
    expect(parsed.errors).toEqual([]);
    return prisma.$transaction((tx) => writeStock(tx, parsed, { replace: false }));
  };
  const free = (reference: string) => prisma.variantUnit.findMany({ where: { variant: { reference }, available: true }, select: { reference: true } });

  it("place les défauts sur le dessin et garde l'écriture des listes", async () => {
    await prisma.choice.create({ data: { group: "defect", label: "éclat" } });
    await write(DEAL);
    const variant = await prisma.productVariant.findUniqueOrThrow({ where: { reference: "AFF-1" } });
    expect(variant.defects).toEqual(["Rayures sur le cadre", "éclat"]);
    expect(variant.diagramMarks).toEqual({ parts: {}, defects: { "éclat": placeOf("phone", "dos bas gauche") } });
  });

  it("un réassort de neuf va sur la même variante, au prix d'achat moyen, chaque appareil avec sa référence", async () => {
    const first = (await write(NEW)).created[0].reference;
    const report = await write(NEW.replace(";5;245000;200000", ";5;240000;180000"));
    expect(report.created).toEqual([]);
    expect(report.restocked).toMatchObject([{ reference: first, quantity: 5, stock: 10 }]);
    expect(report.toCheck.map((item) => item.message).join()).toContain("245000 → 240000");
    expect(await prisma.productVariant.findUniqueOrThrow({ where: { reference: first } })).toMatchObject({ stock: 10, purchasePrice: 190000, price: 240000 });
    expect(await free(first)).toHaveLength(10);
    expect(await prisma.$transaction((tx) => takeVariantStock(tx, first, 10))).toHaveLength(10);
  });

  it("deux lignes d'occasions identiques font un seul lot ; un défaut en plus fait une autre variante", async () => {
    const other = XIAOMI.replace("86 à 94 %;;;", "86 à 94 %;;Coins marqués;");
    const report = await write(XIAOMI, XIAOMI, other);
    expect(report.created.map((item) => item.stock)).toEqual([3, 3]);
    expect(report.restocked).toMatchObject([{ quantity: 3, stock: 6 }]);
  });

  it("garde les références écrites pour un lot, et ne redonne jamais celle d'un appareil", async () => {
    await write(XIAOMI.replace(";;;3;", ";SMART0700 SMART0701 SMART0702;;3;"));
    expect((await free("SMART0700")).map((unit) => unit.reference)).toEqual(["SMART0700", "SMART0701", "SMART0702"]);
    expect((await write(NEW)).created[0].reference).toBe("SMART0703");
    await expect(write(NEW.replace(";12;;;;5;", ";12;;SMART0702;;1;"))).rejects.toThrow("déjà dans le stock");
  });

  it("refuse une couleur absente ou inconnue quand le modèle en a plusieurs", async () => {
    await prisma.deviceModel.update({ where: { id: catalog.iphone.id }, data: { colors: ["Titane bleu", "Titane noir"] } });
    await expect(write(NEW.replace("Titane noir", ""))).rejects.toThrow("couleur manquante (couleurs du modèle : Titane bleu, Titane noir)");
    await expect(write(NEW.replace("Titane noir", "Noir"))).rejects.toThrow("couleur inconnue");
    await prisma.deviceModel.update({ where: { id: catalog.iphone.id }, data: { colors: ["Titane noir"] } });
    expect((await write(NEW.replace("Titane noir", ""))).created[0].options.Couleur).toBe("Titane noir");
  });

  it("retrouve un Redmi resté à son ancienne adresse Xiaomi", async () => {
    const model = await prisma.deviceModel.create({ data: { brand: "Redmi", name: "Redmi 15", slug: "xiaomi-redmi-15", kind: "phone", colors: ["Titan Gray"] } });
    await prisma.product.create({ data: { name: "Redmi 15", slug: "redmi-15", description: "", categoryId: catalog.phones.id, deviceModelId: model.id } });
    expect((await write(XIAOMI)).newModels).toEqual([]);
  });

  it("propose les modèles proches d'un nom inconnu", async () => {
    await expect(write(NEW.replace("iPhone 15 Pro Max", "iPhone 15 Promax"))).rejects.toThrow("proches : iPhone 15 Pro Max");
  });

  it("ajoute le stock d'un accessoire, l'offre avec un téléphone et écrit ce qui est fourni", async () => {
    // Le prix d'achat du stock déjà là est inconnu : le magasin doit le dire, rien n'est supposé.
    await expect(write(CHARGER)).rejects.toThrow("prix d'achat du stock actuel");
    await prisma.productVariant.update({ where: { reference: "CHG-20W" }, data: { purchasePrice: 1000 } });
    const report = await write(CHARGER, `${NEW.slice(0, -1)}Chargeur USB-C 20 W x2;;Câble USB-C`);
    expect(report.restocked).toMatchObject([{ reference: "CHG-20W", quantity: 7, stock: 12 }]);
    const phone = await prisma.productVariant.findUniqueOrThrow({ where: { reference: report.created[0].reference }, include: { gifts: true } });
    expect(phone).toMatchObject({ included: ["Câble USB-C"], gifts: [{ giftVariantId: catalog.chargerVariant.id, quantity: 2 }] });
    expect(await prisma.productVariant.findUniqueOrThrow({ where: { reference: "CHG-20W" } })).toMatchObject({ price: 2800, purchasePrice: 1175 });
  });

  it("crée un accessoire absent avec sa fiche, sa marque et ses téléphones compatibles, et refuse ce qu'il ne connaît pas", async () => {
    const line = "Accessoires : Anker;Baseus;Câble tressé;Noir;;;Longueur : 2 m;neuf;;;;;;;;;;;4;1500;600;;;;iPhone 15 Pro Max";
    await expect(write(line)).rejects.toThrow("Accessoire absent");
    ACCESSORY_SHEETS["Câble tressé"] = { description: "Tressé", specs: { Puissance: "60 W" }, image: "cable" };
    try {
      await expect(write(line.replace("iPhone 15 Pro Max", "iPhone 99"))).rejects.toThrow("iPhone 99");
      await write(line);
    } finally {
      delete ACCESSORY_SHEETS["Câble tressé"];
    }
    const product = await prisma.product.findFirstOrThrow({ where: { name: "Câble tressé" }, include: { maker: true, compatibleModels: true, variants: true } });
    expect(product).toMatchObject({ minPrice: 1500, maker: { name: "Baseus" }, compatibleModels: [{ name: "iPhone 15 Pro Max" }], variants: [{ stock: 4, options: { Longueur: "2 m", Couleur: "Noir" } }] });
  });

  it("donne à un PC tous ses usages et leur gamme, sans changer ceux déjà réglés", async () => {
    const category = await prisma.category.create({ data: { name: "PC portables", slug: "ordinateurs-portables", kind: "laptop" } });
    const model = await prisma.deviceModel.create({ data: { brand: "Dell", name: "G15 5511", slug: "dell-g15-5511", kind: "laptop", colors: ["Noir"] } });
    const product = await prisma.product.create({
      data: { name: "Dell G15 5511", slug: "dell-g15-5511", description: "", categoryId: category.id, deviceModelId: model.id, specs: { Usage: "Gaming", Poids: "2,8 kg", Écran: "15,6 pouces" } },
    });
    const report = await write(PC);
    const after = await prisma.product.findUniqueOrThrow({ where: { id: product.id }, include: { variants: true } });
    expect((after.specs as Record<string, string>).Usage).toBe("Gaming · Web et famille · Études et bureautique · Montage vidéo et photo · Graphisme et design · Développement · 3D et architecture");
    expect(after.variants[0].usage).toContain("Gaming : milieu de gamme");
    expect(after.variants[0].usage).toContain("Montage vidéo et photo : haut de gamme");
    expect(report.incomplete.join()).toContain("Dell G15 5511 : ");
    await prisma.productVariant.update({ where: { id: after.variants[0].id }, data: { usage: "Gaming : haut de gamme" } });
    await write(PC.replace("148000", "150000"));
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: after.variants[0].id } })).usage).toMatch(/^Gaming : haut de gamme · /);
  });
});

describe("le dessin de l'appareil, copié du site", () => {
  it("a les mêmes zones et les mêmes valeurs connues", async () => {
    const shop = new URL("../../client/src/features/shop", import.meta.url).href;
    const { DIAGRAM_ZONES } = await import(`${shop}/diagramShapes.ts`);
    const { hasZone } = await import(`${shop}/diagramZones.ts`);
    for (const kind of ["phone", "tablet", "laptop"] as const) {
      const shapes = new Map<string, { shape: { x: number; y: number; w: number; h: number } | null }>(DIAGRAM_ZONES[kind]);
      for (const [zone, box] of Object.entries(BOXES[kind])) {
        const shape = shapes.get(zone)?.shape;
        expect([shape?.x, shape?.y, shape?.w, shape?.h], `${kind} ${zone}`).toEqual(box);
      }
      for (const label of [...DRAWN[kind].parts, ...DRAWN[kind].defects]) expect(hasZone(label, kind), `${kind} ${label}`).toBe(true);
    }
  });

  it.each([
    ["phone", "écran haut droite", { x: 83.1, y: 39.5 }],
    ["phone", "cadre droite", { x: 100, y: 100 }],
    ["phone", "haut-parleur", { x: 55, y: 12.5 }],
    ["laptop", "capot bas gauche", { x: 59.6, y: 90.6 }],
    ["laptop", "dos", null],
    ["phone", "cadre", null],
  ] as const)("%s, « %s »", (kind, place, point) => {
    expect(placeOf(kind, place)).toEqual(point);
  });
});
