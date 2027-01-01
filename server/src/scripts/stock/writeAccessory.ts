// Écrit un accessoire de la liste : du stock en plus sur la variante qui existe, sinon une variante, sinon un produit dont la fiche
// est dans `newSheets.ts`.
import { findLibraryLogo } from "../../config/brandLogos.js";
import type { Tx } from "../../config/db.js";
import { slugify } from "../../utils/slugify.js";
import { uniqueProductSlug } from "../import/catalog.js";
import { ACCESSORY_SHEETS } from "./newSheets.js";
import type { AccessoryRow } from "./parseList.js";
import { plain } from "./text.js";
import { sameOptions, type StockError, type StockReport, type Words } from "./writeStock.js";

type Tools = {
  report: StockReport;
  errors: StockError[];
  words: Words;
  receive: (line: number, variantId: number, quantity: number, unitCost: number) => Promise<{ stock: number } | null>;
  nextReference: (kind: "accessory") => string;
};

// Rend le produit touché, ou `null` quand la ligne est refusée.
export async function writeAccessory(db: Tx, row: AccessoryRow, { report, errors, words, receive, nextReference }: Tools): Promise<number | null> {
  const refuse = (message: string) => {
    errors.push({ line: row.line, message });
    return null;
  };
  const types = await db.brand.findMany({ where: { category: { kind: "accessory" } }, select: { id: true, name: true, categoryId: true } });
  const type = types.find((type) => plain(type.name) === plain(row.type));
  if (!type) return refuse(`Type d'accessoire inconnu : « ${row.type} » (${types.map((type) => type.name).join(", ")})`);

  const compatible: { id: number }[] = [];
  const models = row.compatible.length > 0 ? await db.deviceModel.findMany({ select: { id: true, name: true, brand: true } }) : [];
  for (const wanted of row.compatible) {
    const found = models.filter((model) => [model.name, `${model.brand} ${model.name}`].some((name) => plain(name) === plain(wanted)));
    if (found.length !== 1) return refuse(`Compatible avec « ${wanted} » : modèle introuvable, écrire son nom exact`);
    compatible.push({ id: found[0].id });
  }

  const products = await db.product.findMany({
    where: { brandId: type.id },
    select: { id: true, name: true, maker: { select: { name: true } }, variants: { where: { status: "published" }, orderBy: { id: "asc" } } },
  });
  const named = products.filter((product) => plain(product.name) === plain(row.name) && (!row.maker || !product.maker || plain(product.maker.name) === plain(row.maker)));
  if (named.length > 1) return refuse(`Plusieurs accessoires s'appellent « ${row.name} » : préciser la marque`);
  const product = named[0];
  const sheet = Object.entries(ACCESSORY_SHEETS).find(([name]) => plain(name) === plain(row.name))?.[1];
  if (!product && !sheet) return refuse(`Accessoire absent de la boutique : « ${row.name} » (sa fiche est à écrire dans newSheets.ts)`);

  const options = await words.options(row.options);
  const included = await words.included("accessory", row.included);
  // Une erreur ailleurs annulera tout : rien n'est écrit, mais chaque ligne est lue.
  if (errors.length > 0) return null;

  const twin = product?.variants.find((variant) => sameOptions((variant.options ?? {}) as Record<string, string>, options));
  if (product && twin) {
    const received = await receive(row.line, twin.id, row.quantity, row.purchasePrice);
    if (!received) return null;
    if (twin.price !== row.price) report.toCheck.push({ line: row.line, message: `${product.name} (${twin.reference}) : prix de vente ${twin.price} → ${row.price}` });
    await db.productVariant.update({
      where: { id: twin.id },
      data: {
        price: row.price,
        ...(row.warrantyMonths ? { warrantyMonths: row.warrantyMonths } : {}),
        ...(included.length > 0 ? { included } : {}),
        ...(compatible.length > 0 ? { compatibleModels: { connect: compatible }, product: { update: { compatibleModels: { connect: compatible } } } } : {}),
      },
    });
    report.restocked.push({ model: product.name, reference: twin.reference, quantity: row.quantity, stock: received.stock });
    return product.id;
  }

  const productId = product?.id ?? (await createProduct(db, row, type, sheet!, compatible, report));
  const reference = row.reference ?? nextReference("accessory");
  await db.productVariant.create({
    data: {
      productId,
      reference,
      options,
      price: row.price,
      purchasePrice: row.purchasePrice,
      stock: row.quantity,
      warrantyMonths: row.warrantyMonths,
      included,
      compatibleModels: { connect: compatible },
    },
  });
  if (product && compatible.length > 0) await db.product.update({ where: { id: productId }, data: { compatibleModels: { connect: compatible } } });
  await db.product.update({ where: { id: productId }, data: { stockedAt: new Date() } });
  report.created.push({ model: row.name, reference, condition: "new", options, stock: row.quantity, price: row.price, purchasePrice: row.purchasePrice });
  return productId;
}

async function createProduct(db: Tx, row: AccessoryRow, type: { id: number; categoryId: number }, sheet: (typeof ACCESSORY_SHEETS)[string], compatible: { id: number }[], report: StockReport) {
  let makerId: number | null = null;
  if (row.maker) {
    const makers = await db.accessoryMaker.findMany({ where: { typeId: type.id }, orderBy: { position: "asc" } });
    const maker =
      makers.find((maker) => plain(maker.name) === plain(row.maker!)) ??
      (await db.accessoryMaker.create({
        data: { typeId: type.id, name: row.maker, slug: slugify(row.maker), logoUrl: findLibraryLogo(row.maker), position: (makers.at(-1)?.position ?? -1) + 1 },
      }));
    if (!makers.includes(maker)) report.newBrands.push(`${maker.name} (${row.type})`);
    makerId = maker.id;
  }
  const product = await db.product.create({
    data: {
      name: row.name,
      slug: await uniqueProductSlug(db, row.name),
      description: sheet.description,
      categoryId: type.categoryId,
      brandId: type.id,
      makerId,
      specs: sheet.specs,
      status: "published",
      images: { create: [{ url: `/products/${sheet.image}.svg`, position: 0 }] },
      compatibleModels: { connect: compatible },
    },
    select: { id: true },
  });
  report.newModels.push(row.name);
  return product.id;
}
