// Écrit en base le stock d'appareils lu dans la liste du magasin. Une ligne = une variante (une occasion en quantité 3 = trois
// variantes : une occasion est UN appareil). Les fiches existantes (textes, photos, couleurs, séries) ne sont jamais modifiées ;
// seul un modèle absent est créé, avec sa fiche de `newSheets.ts`. Les accessoires ne sont jamais touchés.
import { findLibraryLogo } from "../../config/brandLogos.js";
import type { Tx } from "../../config/db.js";
import type { ChoiceGroup, OrderStatus } from "../../generated/prisma/client.js";
import { addMissingModelColors, sameColor } from "../../modules/models/modelColors.js";
import { modelSlug } from "../../modules/models/modelSlug.js";
import { variantSchema } from "../../modules/products/product.schema.js";
import { refreshMinPrice } from "../../modules/products/product.service.js";
import { referencer } from "../../modules/products/reference.js";
import { defaultWarrantyMonths } from "../../modules/products/warranty.js";
import { slugify } from "../../utils/slugify.js";
import { BRAND_NAMES, CATEGORIES, IMAGES, OPTION_GROUPS, productNameOf, uniqueProductSlug } from "../import/catalog.js";
import { estimatePurchasePrice } from "../lib/estimatePurchasePrice.js";
import { describe } from "../lib/fillNew.js";
import { fillSeries } from "../lib/series.js";
import { NEW_SHEETS } from "./newSheets.js";
import type { DeviceKind, StockRow } from "./parseList.js";

const DEVICE_KINDS: DeviceKind[] = ["phone", "tablet", "laptop"];
// Une commande pas encore terminée peut rendre son stock (annulation, retour) : sa variante doit encore exister.
const OPEN_ORDERS: OrderStatus[] = ["pending", "confirmed", "shipped", "delivered", "reserved"];
// Une commande qui n'a pas abouti : son appareil n'a pas été vendu, sa référence peut revenir dans une liste.
const UNSOLD_ORDERS: OrderStatus[] = ["cancelled", "expired", "returned"];

export type StockReport = {
  removed: Record<DeviceKind, number>;
  removedMedia: number;
  created: { model: string; reference: string; condition: "new" | "refurbished"; options: Record<string, string>; stock: number; price: number; purchasePrice: number }[];
  newModels: string[];
  newBrands: string[];
  newChoices: string[];
  // Ce que le script a dû choisir lui-même : à vérifier par le magasin.
  assumed: { line: number; message: string }[];
  withoutVariant: number;
};

// Les erreurs qui dépendent de la base (modèle inconnu, référence déjà prise) : toutes en une fois, rien n'est écrit.
export class StockListError extends Error {
  constructor(readonly errors: { line: number; message: string }[]) {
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
export async function writeStock(db: Tx, rows: StockRow[], { replace }: { replace: boolean }): Promise<StockReport> {
  const errors: { line: number; message: string }[] = [];
  const report: StockReport = {
    removed: { phone: 0, tablet: 0, laptop: 0 },
    removedMedia: 0,
    created: [],
    newModels: [],
    newBrands: [],
    newChoices: [],
    assumed: [],
    withoutVariant: 0,
  };
  const touched: number[] = [];

  // Les numéros déjà donnés, lus AVANT la suppression : une référence d'une ancienne vente n'est jamais redonnée.
  const known = await db.productVariant.findMany({
    select: { reference: true, product: { select: { category: { select: { kind: true } } } } },
  });
  if (replace) {
    const { productIds, ...removal } = await removeDeviceVariants(db);
    Object.assign(report, removal);
    touched.push(...productIds);
  }
  // Une vente garde la référence de son appareil, même quand la variante n'existe plus. Lu après le verrou de la suppression : une vente conclue
  // pendant l'import est vue aussi.
  const ordered = await db.orderItem.findMany({ select: { reference: true, order: { select: { status: true } } } });
  const sold = new Set(ordered.filter((item) => !UNSOLD_ORDERS.includes(item.order.status)).map((item) => item.reference));
  const nextReference = referencer([
    ...ordered.flatMap(({ reference }) => DEVICE_KINDS.map((kind) => ({ kind, reference }))),
    ...known.map((variant) => ({ kind: variant.product.category.kind, reference: variant.reference })),
    ...rows.map((row) => ({ kind: row.kind, reference: row.reference })).filter((row) => row.reference !== null),
  ]);
  const taken = await db.productVariant.findMany({
    where: {
      OR: [
        { reference: { in: rows.flatMap((row) => row.reference ?? []) } },
        { serialNumber: { in: rows.flatMap((row) => row.serialNumber ?? []) } },
      ],
    },
    select: { reference: true, serialNumber: true },
  });
  const takenCodes = new Set(taken.flatMap((variant) => [variant.reference, variant.serialNumber]));
  for (const row of rows) {
    for (const code of [row.reference, row.serialNumber]) {
      if (code && takenCodes.has(code)) errors.push({ line: row.line, message: `« ${code} » est déjà dans le stock` });
    }
    if (row.reference && sold.has(row.reference) && !takenCodes.has(row.reference)) {
      errors.push({ line: row.line, message: `« ${row.reference} » est la référence d'un appareil déjà vendu` });
    }
  }

  // Une valeur déjà dans les listes du back-office garde l'écriture de la liste.
  const choices = await db.choice.findMany({ select: { group: true, label: true, listId: true } });
  const cycles = await db.choiceList.findUnique({ where: { name: "Cycle de charge" }, select: { id: true } });
  const spell = async (group: ChoiceGroup, label: string): Promise<string> => {
    const found = choices.find((choice) => choice.group === group && sameColor(choice.label, label));
    if (found) return found.label;
    await db.choice.create({ data: { group, label } });
    choices.push({ group, label, listId: null });
    report.newChoices.push(label);
    return label;
  };
  const spellAll = async (group: ChoiceGroup, labels: string[]) => {
    const spelled: string[] = [];
    for (const label of labels) spelled.push(await spell(group, label));
    return spelled;
  };

  const models = new Map<string, { id: number; colors: string[]; productId: number }>();
  for (const row of rows) {
    const slug = modelSlug(row.maker, row.model);
    let model = models.get(slug);
    if (!model) {
      const found = await findOrCreateModel(db, row, report);
      if (!found) {
        errors.push({ line: row.line, message: `Modèle absent de la boutique : « ${row.maker} ${row.model} »` });
        continue;
      }
      model = found;
      models.set(slug, model);
    }
    const name = productNameOf(row.maker, row.model);

    let color = row.color && (model.colors.find((known) => sameColor(known, row.color!)) ?? row.color);
    if (!color) {
      color = model.colors[0] ?? "Noir";
      report.assumed.push({ line: row.line, message: `${name} : couleur non précisée, « ${color} » mise par défaut` });
    }
    if (!model.colors.some((known) => sameColor(known, color!))) {
      model.colors = await addMissingModelColors(db, model.id, [color]);
      color = model.colors.at(-1)!;
      report.newChoices.push(`${name} : couleur « ${color} »`);
    }

    const options: Record<string, string> = {};
    for (const [key, value] of Object.entries(row.options)) {
      const group = key === "Clavier" ? "keyboard" : OPTION_GROUPS[key];
      options[key] = group ? await spell(group, value) : value;
      if (key === "Cycle de charge" && cycles) {
        await db.choice.createMany({ data: [{ listId: cycles.id, label: value }], skipDuplicates: true });
      }
    }
    options.Couleur = color;

    const purchasePrice = row.purchasePrice ?? estimatePurchasePrice(row.price, row.kind, row.condition);
    // Un neuf en quantité 5 est une variante en stock 5 ; cinq occasions sont cinq appareils, donc cinq variantes.
    const copies = row.condition === "new" ? 1 : row.quantity;
    for (let copy = 0; copy < copies; copy++) {
      const parsed = variantSchema.safeParse({
        options,
        price: row.price,
        purchasePrice,
        stock: row.condition === "new" ? row.quantity : 1,
        condition: row.condition,
        grade: row.grade,
        batteryHealth: row.batteryHealth,
        replacedParts: await spellAll("replaced_part", row.replacedParts),
        compatibleParts: await spellAll("replaced_part", row.compatibleParts),
        defects: await spellAll("defect", row.defects),
        limitations: await spellAll("limitation", row.limitations),
        withBox: row.withBox,
        details: row.details,
        warrantyMonths: row.warrantyMonths ?? defaultWarrantyMonths(row.kind, row.condition),
        origin: row.origin && (await spell("origin", row.origin)),
        reference: row.reference ?? nextReference(row.kind),
        serialNumber: row.serialNumber,
      });
      if (!parsed.success) {
        errors.push(...parsed.error.issues.map((issue) => ({ line: row.line, message: `${issue.path.join(".")} : ${issue.message}` })));
        break;
      }
      // Une erreur connue annulera tout : on finit la lecture pour toutes les dire, sans écrire de doublon.
      if (errors.length > 0) continue;
      const { gifts: _gifts, compatibleModelIds: _models, loadedStock: _loaded, removedReferences: _removed, origins: _origins, id: _id, reference, ...data } = parsed.data;
      await db.productVariant.create({ data: { ...data, reference: reference!, productId: model.productId } });
      report.created.push({ model: name, reference: reference!, condition: data.condition, options, stock: data.stock, price: data.price, purchasePrice });
    }
    touched.push(model.productId);
  }
  if (errors.length > 0) throw new StockListError(errors.sort((a, b) => a.line - b.line));

  await db.product.updateMany({ where: { id: { in: [...models.values()].map((model) => model.productId) } }, data: { stockedAt: new Date() } });
  await refreshMinPrice(db, touched);
  report.withoutVariant = await db.product.count({ where: { category: { kind: { in: DEVICE_KINDS } }, variants: { none: {} } } });
  return report;
}

async function findOrCreateModel(db: Tx, row: StockRow, report: StockReport) {
  const { kind, maker } = row;
  const existing = await db.deviceModel.findUnique({
    where: { slug: modelSlug(maker, row.model) },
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
