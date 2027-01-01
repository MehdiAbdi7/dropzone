// Écrit en base le stock lu dans la liste du magasin. Une ligne = une variante avec sa quantité (un lot d'occasions identiques aussi,
// avec une référence par appareil) ; ce que la boutique a déjà à l'identique reçoit du stock, au prix d'achat moyen. Les fiches
// existantes (textes, photos, couleurs, séries) ne sont jamais modifiées, sauf les usages d'un PC, complétés ; seul un modèle absent
// est créé, avec sa fiche de `newSheets.ts`.
import { isFullRam } from "../../utils/laptopRam.js";
import type { z } from "zod";
import { findLibraryLogo } from "../../config/brandLogos.js";
import type { Tx } from "../../config/db.js";
import type { ChoiceGroup, OrderStatus, ProductKind, ProductVariant } from "../../generated/prisma/client.js";
import { addMissingModelColors } from "../../modules/models/modelColors.js";
import { modelSlug } from "../../modules/models/modelSlug.js";
import type { DiagramMarks } from "../../modules/products/diagramMarks.js";
import { variantSchema } from "../../modules/products/product.schema.js";
import { refreshMinPrice } from "../../modules/products/product.service.js";
import { referencer } from "../../modules/products/reference.js";
import { receiveStock } from "../../modules/products/variantArrival.service.js";
import { AppError } from "../../utils/AppError.js";
import { slugify } from "../../utils/slugify.js";
import { BRAND_NAMES, CATEGORIES, IMAGES, OPTION_GROUPS, productNameOf, uniqueProductSlug } from "../import/catalog.js";
import { describe } from "../lib/fillNew.js";
import { fillSeries } from "../lib/series.js";
import { proposeTier, proposeUsages } from "../lib/usageTiers.js";
import { NEW_SHEETS } from "./newSheets.js";
import type { AccessoryRow, DeviceKind, StockRow } from "./parseList.js";
import type { Point } from "./places.js";
import { plain } from "./text.js";
import { writeAccessory } from "./writeAccessory.js";

const DEVICE_KINDS: DeviceKind[] = ["phone", "tablet", "laptop"];
// Une commande pas encore terminée peut rendre son stock (annulation, retour) : sa variante doit encore exister.
const OPEN_ORDERS: OrderStatus[] = ["pending", "confirmed", "shipped", "delivered", "reserved"];
// Une commande qui n'a pas abouti : son appareil n'a pas été vendu, sa référence peut revenir dans une liste.
const UNSOLD_ORDERS: OrderStatus[] = ["cancelled", "expired", "returned"];

type ProductVariantInput = z.infer<typeof variantSchema>;
export type StockError = { line: number; message: string };
// Les valeurs des listes, dans l'écriture du back-office.
export type Words = {
  one: (group: ChoiceGroup, label: string) => Promise<string>;
  all: (group: ChoiceGroup, labels: string[]) => Promise<string[]>;
  options: (options: Record<string, string>) => Promise<Record<string, string>>;
  included: (kind: ProductKind, labels: string[]) => Promise<string[]>;
};

export type StockReport = {
  removed: Record<DeviceKind, number>;
  removedMedia: number;
  created: { model: string; reference: string; condition: "new" | "refurbished"; options: Record<string, string>; stock: number; price: number; purchasePrice: number }[];
  // Une variante déjà en boutique, qui a reçu du stock.
  restocked: { model: string; reference: string; quantity: number; stock: number }[];
  newModels: string[];
  newBrands: string[];
  newChoices: string[];
  // Les usages de chaque configuration de PC, à relire.
  usages: { model: string; reference: string; config: string; usage: string }[];
  // Les lignes qui manquent à une fiche, à finir avant d'écrire.
  incomplete: string[];
  // Ce que la liste ne dit pas ou ce qu'elle change : à vérifier par le magasin.
  toCheck: StockError[];
  withoutVariant: number;
};

// Les erreurs qui dépendent de la base (modèle inconnu, référence déjà prise) : toutes en une fois, rien n'est écrit.
export class StockListError extends Error {
  constructor(readonly errors: StockError[]) {
    super(errors.map((error) => `Ligne ${error.line} : ${error.message}`).join("\n"));
  }
}

async function removeDeviceVariants(db: Tx): Promise<Pick<StockReport, "removed" | "removedMedia"> & { productIds: number[] }> {
  // Les lignes sont verrouillées AVANT de lire les commandes : un client qui commande au même moment passe soit avant (sa commande
  // est vue juste après), soit après la suppression (« stock vient de changer »). Seules ces lignes sont ensuite supprimées.
  const locked = await db.$queryRaw<{ id: number }[]>`
    SELECT v.id FROM product_variants v
    JOIN products p ON p.id = v.product_id
    JOIN categories c ON c.id = p.category_id
    WHERE c.kind::text = ANY(${DEVICE_KINDS})
    ORDER BY v.reference
    FOR UPDATE OF v`;
  const where = { id: { in: locked.map((variant) => variant.id) } };
  const variants = await db.productVariant.findMany({
    where,
    select: { productId: true, reference: true, media: { select: { publicId: true, kind: true } }, product: { select: { category: { select: { kind: true } } } } },
  });
  const open = await db.orderItem.findMany({
    where: { reference: { in: variants.map((variant) => variant.reference) }, order: { status: { in: OPEN_ORDERS } } },
    select: { reference: true, name: true },
  });
  if (open.length > 0) {
    throw new Error(`Commandes en cours sur des appareils à supprimer : ${open.map((item) => `${item.name} (${item.reference})`).join(", ")}`);
  }
  // Les fichiers Cloudinary : la cascade de la base ne les efface pas, le balayage de l'API lit cette table et s'en charge.
  const media = variants.flatMap((variant) => variant.media);
  const files = media.flatMap(({ publicId, kind }) => (publicId ? [{ publicId, kind }] : []));
  if (files.length > 0) await db.mediaOrphan.createMany({ data: files });
  await db.productVariant.deleteMany({ where });

  const removed = { phone: 0, tablet: 0, laptop: 0 };
  for (const variant of variants) removed[variant.product.category.kind as DeviceKind] += 1;
  return { removed, removedMedia: media.length, productIds: variants.map((variant) => variant.productId) };
}

// `replace` : vide d'abord le stock d'appareils. Sans lui, la liste s'ajoute au stock (un arrivage).
export async function writeStock(
  db: Tx,
  { rows, accessories = [] }: { rows: StockRow[]; accessories?: AccessoryRow[] },
  { replace }: { replace: boolean },
): Promise<StockReport> {
  const errors: StockError[] = [];
  const report: StockReport = {
    removed: { phone: 0, tablet: 0, laptop: 0 },
    removedMedia: 0,
    created: [],
    restocked: [],
    newModels: [],
    newBrands: [],
    newChoices: [],
    usages: [],
    incomplete: [],
    toCheck: [],
    withoutVariant: 0,
  };
  const touched: number[] = [];

  // Les numéros déjà donnés, lus AVANT la suppression : une référence d'une ancienne vente n'est jamais redonnée. Ceux des appareils
  // d'un lot en font partie.
  const kindOf = { select: { category: { select: { kind: true } } } } as const;
  const known = [
    ...(await db.productVariant.findMany({ select: { reference: true, product: kindOf } })),
    ...(await db.variantUnit.findMany({ select: { reference: true, variant: { select: { product: kindOf } } } })).map((unit) => ({
      reference: unit.reference,
      product: unit.variant.product,
    })),
  ];
  if (replace) {
    const { productIds, ...removal } = await removeDeviceVariants(db);
    Object.assign(report, removal);
    touched.push(...productIds);
  }
  // Une vente garde la référence de son appareil, même quand la variante n'existe plus. Lu après le verrou de la suppression : une vente conclue
  // pendant l'import est vue aussi.
  const ordered = await db.orderItem.findMany({ select: { reference: true, order: { select: { status: true } } } });
  const orderedReferences = new Set(ordered.map((item) => item.reference));
  const sold = new Set(ordered.filter((item) => !UNSOLD_ORDERS.includes(item.order.status)).map((item) => item.reference));
  const listed = [
    ...rows.flatMap((row) => row.references.map((reference) => ({ line: row.line, kind: row.kind, reference }))),
    ...accessories.flatMap((row) => (row.reference ? [{ line: row.line, kind: "accessory" as const, reference: row.reference }] : [])),
  ];
  const nextReference = referencer([
    ...ordered.flatMap(({ reference }) => [...DEVICE_KINDS, "accessory" as const].map((kind) => ({ kind, reference }))),
    ...known.map((variant) => ({ kind: variant.product.category.kind, reference: variant.reference })),
    ...listed,
  ]);
  const references = listed.map((item) => item.reference);
  const serials = rows.flatMap((row) => row.serialNumber ?? []);
  const taken = new Set([
    ...(await db.productVariant.findMany({ where: { reference: { in: references } }, select: { reference: true } })).map((variant) => variant.reference),
    ...(await db.variantUnit.findMany({ where: { reference: { in: references } }, select: { reference: true } })).map((unit) => unit.reference),
  ]);
  const takenSerials = new Set((await db.productVariant.findMany({ where: { serialNumber: { in: serials } }, select: { serialNumber: true } })).map((variant) => variant.serialNumber));
  for (const { line, reference } of listed) {
    if (taken.has(reference)) errors.push({ line, message: `« ${reference} » est déjà dans le stock` });
    else if (sold.has(reference)) errors.push({ line, message: `« ${reference} » est la référence d'un appareil déjà vendu` });
  }
  for (const { line, serialNumber } of rows) {
    if (serialNumber && takenSerials.has(serialNumber)) errors.push({ line, message: `« ${serialNumber} » est déjà dans le stock` });
  }

  const words = await spelling(db, report);
  const receive = async (line: number, variantId: number, quantity: number, unitCost: number, lot = false) => {
    try {
      return await receiveStock(db, variantId, { quantity, unitCost }, { lot });
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      errors.push({ line, message: error.message });
      return null;
    }
  };
  // Chaque appareil en stock a sa référence : celles de la liste, puis celle de la variante si personne ne l'a portée, puis la suite.
  const giveUnits = async (variant: { id: number; reference: string; stock: number }, kind: DeviceKind, given: string[]) => {
    const units = await db.variantUnit.findMany({ where: { variantId: variant.id }, select: { reference: true, available: true } });
    const missing = variant.stock - units.filter((unit) => unit.available).length;
    const own = given.includes(variant.reference) || units.some((unit) => unit.reference === variant.reference) || orderedReferences.has(variant.reference) ? [] : [variant.reference];
    const next = [...given, ...own].slice(0, missing);
    while (next.length < missing) next.push(nextReference(kind));
    await db.variantUnit.createMany({ data: next.map((reference) => ({ variantId: variant.id, reference })) });
  };

  // Les accessoires d'abord : un téléphone de la même liste peut en offrir un.
  for (const row of accessories) {
    const productId = await writeAccessory(db, row, { report, errors, words, receive, nextReference });
    if (productId) touched.push(productId);
  }

  // `open` : un modèle sans couleur officielle reçoit celles de la liste.
  const models = new Map<string, { id: number; colors: string[]; productId: number; open: boolean }>();
  for (const row of rows) {
    const slug = modelSlug(row.maker, row.model);
    let model = models.get(slug);
    if (!model) {
      const found = await findOrCreateModel(db, row, report);
      if (!found) {
        errors.push({ line: row.line, message: `Modèle absent de la boutique : « ${row.maker} ${row.model} »${await nearModels(db, row)}` });
        continue;
      }
      model = { ...found, open: found.colors.length === 0 };
      models.set(slug, model);
    }
    touched.push(model.productId);
    const name = productNameOf(row.maker, row.model);

    // La couleur n'est jamais devinée : une seule couleur officielle la donne, sinon le magasin la dit.
    let color = row.color ? model.colors.find((known) => plain(known) === plain(row.color!)) : !model.open && model.colors.length === 1 ? model.colors[0] : undefined;
    if (!color && !(model.open && row.color)) {
      const choice = model.colors.length > 0 ? ` (couleurs du modèle : ${model.colors.join(", ")})` : "";
      errors.push({ line: row.line, message: `${name} : ${row.color ? `couleur inconnue « ${row.color} »` : "couleur manquante"}${choice}` });
      continue;
    }
    if (!row.color) report.toCheck.push({ line: row.line, message: `${name} : couleur non écrite, « ${color} » est la seule du modèle` });
    if (!color) {
      model.colors = await addMissingModelColors(db, model.id, [row.color!]);
      color = model.colors.at(-1)!;
      report.newChoices.push(`${name} : couleur « ${color} »`);
    }

    const options: Record<string, string> = { ...(await words.options(row.options)), Couleur: color };
    const gifts = await findGifts(db, row, errors);
    const replacedParts = await words.all("replaced_part", row.replacedParts);
    const defects = await words.all("defect", row.defects);
    const spelled = (labels: string[], written: string[], marks: Record<string, Point>) =>
      Object.fromEntries(labels.flatMap((label, index) => (marks[written[index]] ? [[label, marks[written[index]]]] : [])));
    const parsed = variantSchema.safeParse({
      options,
      price: row.price,
      purchasePrice: row.purchasePrice,
      stock: row.quantity,
      condition: row.condition,
      grade: row.grade,
      batteryHealth: row.batteryHealth,
      batteryHealthMax: row.batteryHealthMax,
      replacedParts,
      compatibleParts: replacedParts.filter((_, index) => row.compatibleParts.includes(row.replacedParts[index])),
      defects,
      diagramMarks: {
        parts: spelled(replacedParts, row.replacedParts, row.diagramMarks.parts),
        defects: spelled(defects, row.defects, row.diagramMarks.defects),
      },
      limitations: await words.all("limitation", row.limitations),
      included: await words.included(row.kind, row.included),
      withBox: row.withBox,
      details: row.details,
      warrantyMonths: row.warrantyMonths,
      origin: row.origin && (await words.one("origin", row.origin)),
      serialNumber: row.serialNumber,
      gifts,
    });
    if (!parsed.success) {
      errors.push(...parsed.error.issues.map((issue) => ({ line: row.line, message: `${issue.path.join(".")} : ${issue.message}` })));
      continue;
    }
    // Une erreur connue annulera tout : on finit la lecture pour toutes les dire, sans écrire de doublon.
    if (errors.length > 0) continue;
    const { gifts: _gifts, compatibleModelIds: _models, loadedStock: _loaded, removedReferences: _removed, origins: _origins, id: _id, reference: _reference, ...data } = parsed.data;

    const same = await db.productVariant.findMany({ where: { productId: model.productId, condition: row.condition, status: "published" }, orderBy: { id: "asc" } });
    const twin = same.find((variant) => isTwin(variant, data));
    if (twin) {
      const received = await receive(row.line, twin.id, row.quantity, row.purchasePrice, row.condition === "refurbished");
      if (!received) continue;
      await giveUnits({ id: twin.id, reference: twin.reference, stock: received.stock }, row.kind, row.references);
      if (twin.price !== row.price) report.toCheck.push({ line: row.line, message: `${name} (${twin.reference}) : prix de vente ${twin.price} → ${row.price}` });
      // La liste est plus récente que la boutique ; ce qu'elle ne dit pas reste.
      await db.productVariant.update({
        where: { id: twin.id },
        data: {
          price: row.price,
          warrantyMonths: row.warrantyMonths,
          ...(data.included.length > 0 ? { included: data.included } : {}),
          ...(gifts.length > 0 ? { gifts: { deleteMany: {}, create: gifts } } : {}),
        },
      });
      report.restocked.push({ model: name, reference: twin.reference, quantity: row.quantity, stock: received.stock });
      continue;
    }
    const near = row.condition === "new" && same.find((variant) => sameText(optionsOf(variant).Stockage, options.Stockage) && sameText(optionsOf(variant).Couleur, options.Couleur));
    if (near) report.toCheck.push({ line: row.line, message: `${name} : variante créée à côté de ${near.reference}, même stockage et même couleur mais une option ou un pays différent` });

    const reference = row.references[0] ?? nextReference(row.kind);
    const created = await db.productVariant.create({ data: { ...data, reference, productId: model.productId, gifts: { create: gifts } }, select: { id: true } });
    await giveUnits({ id: created.id, reference, stock: row.quantity }, row.kind, row.references);
    report.created.push({ model: name, reference, condition: row.condition, options, stock: row.quantity, price: row.price, purchasePrice: row.purchasePrice });
    for (const [missing, label] of [[row.grade === null, "note"], [!row.origin, "pays d'origine"], [!row.serialNumber && row.quantity === 1, "IMEI ou n° de série"]] as const) {
      if (missing && (row.condition === "refurbished" || label === "pays d'origine")) report.toCheck.push({ line: row.line, message: `${name} (${reference}) : ${label} non écrit dans la liste` });
    }
  }
  if (errors.length > 0) throw new StockListError(errors.sort((a, b) => a.line - b.line));

  const productIds = [...new Set([...models.values()].map((model) => model.productId))];
  await fillUsages(db, productIds, report);
  await checkSheets(db, productIds, report);
  await db.product.updateMany({ where: { id: { in: productIds } }, data: { stockedAt: new Date() } });
  await refreshMinPrice(db, [...new Set(touched)]);
  report.withoutVariant = await db.product.count({ where: { category: { kind: { in: DEVICE_KINDS } }, variants: { none: {} } } });
  return report;
}

const optionsOf = (variant: { options: unknown }) => (variant.options ?? {}) as Record<string, string>;
const sameText = (a: string | null | undefined, b: string | null | undefined) => plain(a ?? "") === plain(b ?? "");
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((label) => b.some((other) => sameText(label, other)));
export const sameOptions = (a: Record<string, string>, b: Record<string, string>) =>
  sameSet(Object.keys(a), Object.keys(b)) && Object.entries(a).every(([key, value]) => sameText(value, b[key]));

// La même variante : un neuf de même configuration et de même pays ; une occasion en plus sans rien qui la distingue, au même prix.
function isTwin(variant: ProductVariant, data: Omit<ProductVariantInput, "reference" | "origins" | "removedReferences" | "gifts" | "compatibleModelIds">): boolean {
  if (!sameOptions(optionsOf(variant), data.options) || !sameText(variant.origin, data.origin)) return false;
  if (data.condition === "new") return true;
  return (
    variant.stock > 0 &&
    variant.serialNumber === null &&
    data.serialNumber === null &&
    variant.price === data.price &&
    variant.grade === data.grade &&
    variant.batteryHealth === data.batteryHealth &&
    variant.batteryHealthMax === data.batteryHealthMax &&
    variant.withBox === data.withBox &&
    variant.warrantyMonths === data.warrantyMonths &&
    sameText(variant.details, data.details) &&
    (["replacedParts", "compatibleParts", "defects", "limitations", "included"] as const).every((key) => sameSet(variant[key], data[key])) &&
    sameMarks(variant.diagramMarks, data.diagramMarks)
  );
}
// La base ne garde pas l'ordre des clés d'un JSON.
const sameMarks = (a: unknown, b: DiagramMarks) => {
  const flat = (marks: Partial<DiagramMarks>) =>
    (["parts", "defects"] as const).flatMap((family) => Object.entries(marks[family] ?? {}).map(([label, { x, y }]) => `${family}|${label}|${x}|${y}`)).sort().join();
  return flat((a ?? {}) as Partial<DiagramMarks>) === flat(b);
};

// Les modèles proches, pour corriger la liste sans chercher.
async function nearModels(db: Tx, row: StockRow): Promise<string> {
  const models = await db.deviceModel.findMany({ where: { brand: row.maker, kind: row.kind }, select: { name: true } });
  const wanted = plain(row.model).split(" ");
  const near = models
    .map(({ name }) => ({ name, common: plain(name).split(" ").filter((word) => wanted.includes(word)).length }))
    .filter(({ common }) => common > 0)
    .sort((a, b) => b.common - a.common)
    .slice(0, 4);
  return near.length > 0 ? ` ; proches : ${near.map(({ name }) => name).join(", ")}` : "";
}

// Les accessoires offerts, trouvés par leur référence ou par leur nom exact.
async function findGifts(db: Tx, row: StockRow, errors: StockError[]) {
  const gifts: { giftVariantId: number; quantity: number }[] = [];
  for (const { label, quantity } of row.gifts) {
    const found = await db.productVariant.findMany({
      where: {
        condition: "new",
        status: "published",
        product: { status: "published", category: { kind: "accessory" } },
        OR: [{ reference: label.toUpperCase() }, { product: { name: { equals: label, mode: "insensitive" } } }],
      },
      select: { id: true, reference: true },
    });
    if (found.length !== 1) {
      const message = found.length === 0 ? "accessoire introuvable, écrire son nom exact ou sa référence" : `plusieurs variantes, écrire la référence (${found.map((variant) => variant.reference).join(", ")})`;
      errors.push({ line: row.line, message: `Offert avec « ${label} » : ${message}` });
    } else if (gifts.some((gift) => gift.giftVariantId === found[0].id)) {
      errors.push({ line: row.line, message: `Offert avec « ${label} » : écrit deux fois, mettre « x2 »` });
    } else {
      gifts.push({ giftVariantId: found[0].id, quantity });
    }
  }
  return gifts;
}

// Une valeur déjà dans les listes du back-office garde l'écriture de la liste ; une nouvelle y est ajoutée, et dite dans le rapport.
async function spelling(db: Tx, report: StockReport): Promise<Words> {
  const choices = await db.choice.findMany({ select: { group: true, label: true, listId: true } });
  const lists = await db.choiceList.findMany({ where: { group: null }, select: { id: true, name: true, kinds: true } });
  const write = async (where: { group: ChoiceGroup; listId: null } | { group: null; listId: number }, label: string) => {
    const found = choices.find((choice) => choice.group === where.group && (where.group !== null || choice.listId === where.listId) && sameText(choice.label, label));
    if (found) return found.label;
    await db.choice.create({ data: { ...where, label } });
    choices.push({ ...where, label });
    report.newChoices.push(label);
    return label;
  };
  const words: Words = {
    one: (group, label) => write({ group, listId: null }, label),
    all: async (group, labels) => {
      const spelled: string[] = [];
      for (const label of labels) spelled.push(await words.one(group, label));
      return spelled;
    },
    options: async (options) => {
      const spelled: Record<string, string> = {};
      for (const [key, value] of Object.entries(options)) {
        const group = key === "Clavier" ? ("keyboard" as const) : OPTION_GROUPS[key];
        const list = lists.find((list) => sameText(list.name, key));
        spelled[list?.name ?? key] = group ? await words.one(group, value) : list ? await write({ group: null, listId: list.id }, value) : value;
      }
      return spelled;
    },
    included: async (kind, labels) => {
      const list = lists.find((list) => plain(list.name).startsWith("fourni avec") && list.kinds.includes(kind));
      const spelled: string[] = [];
      for (const label of labels) spelled.push(list ? await write({ group: null, listId: list.id }, label) : label);
      return spelled;
    },
  };
  return words;
}

// Les usages de chaque PC de la liste : ceux que ses configurations permettent et que la fiche n'a pas encore, puis la gamme de chaque
// variante. Un usage ou une gamme déjà réglés au back-office ne changent jamais.
async function fillUsages(db: Tx, productIds: number[], report: StockReport) {
  const products = await db.product.findMany({
    where: { id: { in: productIds }, category: { kind: "laptop" } },
    select: { id: true, name: true, specs: true, variants: { select: { id: true, reference: true, options: true, usage: true } } },
  });
  const named = (value: string | null | undefined) => (value ?? "").split(" · ").map((part) => part.trim()).filter(Boolean);
  const labelOf = (part: string) => part.split(" : ")[0].trim();
  for (const product of products) {
    const specs = (product.specs ?? {}) as Record<string, string>;
    const configs = product.variants.map((variant) => {
      const read = (key: string) => optionsOf(variant)[key] ?? specs[key] ?? null;
      return { variant, config: { cpu: read("Processeur"), ram: read("RAM"), gpu: read("Carte graphique"), weight: read("Poids") } };
    });
    const before = named(specs.Usage).map(labelOf);
    const proposed = new Set(configs.flatMap(({ config }) => proposeUsages(config, { name: product.name, screen: specs.Écran ?? null })));
    const added = [...proposed].filter((usage) => !before.includes(usage));
    if (added.length > 0) {
      await db.product.update({ where: { id: product.id }, data: { specs: { ...specs, Usage: [...named(specs.Usage), ...added].join(" · ") } } });
    }
    for (const { variant, config } of configs) {
      const own = named(variant.usage);
      const missing = [...before, ...added].filter((usage) => !own.some((part) => labelOf(part) === usage));
      const tiers = missing.map((usage) => ({ usage, tier: proposeTier(usage, config) }));
      const unknown = tiers.filter(({ tier }) => !tier).map(({ usage }) => usage);
      if (unknown.length > 0) report.incomplete.push(`${product.name} (${variant.reference}) : gamme impossible à juger pour ${unknown.join(", ")}`);
      const usage = [...own, ...tiers.filter(({ tier }) => tier).map(({ usage, tier }) => `${usage} : ${tier}`)].join(" · ");
      if (usage !== (variant.usage ?? "")) await db.productVariant.update({ where: { id: variant.id }, data: { usage } });
      report.usages.push({ model: product.name, reference: variant.reference, config: [config.cpu, config.ram, config.gpu].filter(Boolean).join(" · "), usage });
    }
  }
}

// Ce qu'une fiche complète dit au moins, pour signaler celles à finir avant d'écrire. Une barre : l'une ou l'autre suffit.
const SHEET_LINES: Record<DeviceKind, string[]> = {
  phone: ["Écran", "Puce", "Appareil photo", "Caméra avant", "Batterie", "Réseau", "Système", "Connecteur", "Résistance à l'eau", "Poids", "Dimensions"],
  tablet: ["Écran", "Puce", "Appareil photo", "Caméra avant", "Batterie", "Système", "Connecteur", "Poids", "Dimensions"],
  laptop: ["Écran", "Processeur", "Détail du processeur", "Carte graphique|Graphique intégré", "Type de clavier", "Ports", "Connectivité sans fil", "Webcam", "Batterie", "Système", "Poids", "Dimensions"],
};
async function checkSheets(db: Tx, productIds: number[], report: StockReport) {
  const products = await db.product.findMany({
    where: { id: { in: productIds } },
    select: { name: true, specs: true, category: { select: { kind: true } }, variants: { select: { options: true } } },
    orderBy: { name: "asc" },
  });
  for (const product of products) {
    const specs = (product.specs ?? {}) as Record<string, string>;
    const has = (key: string) => key in specs || (product.variants.length > 0 && product.variants.every((variant) => key in optionsOf(variant)));
    const missing = SHEET_LINES[product.category.kind as DeviceKind].filter((line) => !line.split("|").some(has));
    const gaps = missing.map((line) => line.split("|")[0]);
    // « 16 Go » ne suffit pas sur un PC : le type et la vitesse aussi (01/01, demande de Mehdi).
    if (product.category.kind === "laptop" && !product.variants.every((variant) => isFullRam(optionsOf(variant).RAM))) gaps.push("type et vitesse de la RAM");
    if (gaps.length > 0) report.incomplete.push(`${product.name} : ${gaps.join(", ")}`);
  }
}

async function findOrCreateModel(db: Tx, row: StockRow, report: StockReport) {
  const { kind, maker } = row;
  // Par son nom aussi : les Redmi ont gardé leur adresse « xiaomi-redmi-… » d'avant leur marque à part.
  const existing = await db.deviceModel.findFirst({
    where: { OR: [{ slug: modelSlug(maker, row.model) }, { brand: maker, name: { equals: row.model, mode: "insensitive" } }] },
    select: { id: true, kind: true, colors: true, products: { select: { id: true }, take: 1 } },
  });
  if (existing?.products[0] && existing.kind === kind) {
    return { id: existing.id, colors: existing.colors, productId: existing.products[0].id };
  }
  const sheet = NEW_SHEETS[`${maker}|${row.model}`];
  if (!sheet || sheet.kind !== kind || (existing && existing.kind !== kind)) return null;

  const labels = sheet.colors.map((color) => color.label);
  await db.choice.createMany({ data: sheet.colors.map(({ label, hex }) => ({ group: "color" as const, label, hex })), skipDuplicates: true });
  const model =
    existing ??
    (await db.deviceModel.create({
      data: { brand: maker, name: row.model, slug: modelSlug(maker, row.model), kind, releaseYear: sheet.year, colors: labels },
      select: { id: true, colors: true },
    }));

  const { name: categoryName, slug: categorySlug } = CATEGORIES[kind];
  const category =
    (await db.category.findUnique({ where: { slug: categorySlug } })) ??
    (await db.category.create({ data: { name: categoryName, slug: categorySlug, kind } }));
  let brand = await db.brand.findFirst({ where: { categoryId: category.id, makerName: maker }, orderBy: { position: "asc" } });
  if (!brand) {
    const brandName = BRAND_NAMES[`${categorySlug}|${maker}`] ?? maker;
    const last = await db.brand.findFirst({ where: { categoryId: category.id }, orderBy: { position: "desc" } });
    brand = await db.brand.create({
      data: {
        categoryId: category.id,
        name: brandName,
        slug: slugify(brandName),
        makerName: maker,
        logoUrl: findLibraryLogo(brandName),
        position: (last?.position ?? -1) + 1,
      },
    });
    report.newBrands.push(`${brandName} (${categoryName})`);
  }
  // Sans série, un modèle n'apparaît nulle part dans la Boutique : mieux vaut s'arrêter que créer une fiche invisible.
  const { assigned } = await fillSeries(db, [model.id]);
  if (assigned === 0 && !existing) throw new Error(`Aucune série prévue pour « ${maker} ${row.model} » (lib/series.ts)`);

  const name = productNameOf(maker, row.model);
  const product = await db.product.create({
    data: {
      name,
      slug: await uniqueProductSlug(db, name),
      description: describe({ blurb: sheet.blurb, stock: 0 }, kind, sheet.specs),
      categoryId: category.id,
      brandId: brand.id,
      deviceModelId: model.id,
      specs: sheet.specs,
      status: "published",
      images: { create: [{ url: IMAGES[kind], position: 0 }] },
    },
    select: { id: true },
  });
  report.newModels.push(name);
  return { id: model.id, colors: model.colors.length > 0 ? model.colors : labels, productId: product.id };
}
