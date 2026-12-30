import { prisma } from "../../config/db.js";
import { searchFinds } from "../products/variantSearch.service.js";

// Ce qui a changé dans le catalogue depuis le numéro `since` (15/12), pour que « Chercher les nouveautés » ne reprenne que
// les pages concernées. `null` : on ne sait pas le dire sûrement, le téléphone revérifie tout.
export type CatalogChanges = {
  products: number[];
  // Les adresses des catégories (« smartphones ») et des affiches (« smartphones/apple/iphone-12 »).
  categories: string[];
  series: string[];
  seriesIds: number[];
  // Les noms de modèles dont la recherche trouverait un des produits changés.
  queries: string[];
  // Les modèles de ces produits : leurs couleurs montrent le stock.
  modelIds: number[];
  // Combien de produits ont changé depuis `since`, sans ceux relus par prudence (OVERLAP).
  count: number;
};

// Au-delà, reprendre seulement ces pages ne gagne plus grand-chose.
const MAX_PRODUCTS = 50;
// Un numéro est réservé avant la fin de l'écriture : on relit un peu en arrière pour ne pas rater une écriture lente.
const OVERLAP = 20;

export async function catalogChanges(since: number): Promise<CatalogChanges | null> {
  // La ligne du téléphone effacée (plus de 14 jours) : ce qui a suivi a pu l'être aussi.
  const mark = await prisma.dataChange.findUnique({ where: { id: since }, select: { id: true } });
  if (!mark) return null;
  const rows = await prisma.dataChange.findMany({
    where: { area: "catalog", id: { gt: since - OVERLAP } },
    distinct: ["productId"],
    orderBy: { id: "desc" },
    select: { id: true, productId: true },
  });
  const ids = rows.map((row) => row.productId);
  if (ids.length > MAX_PRODUCTS || ids.includes(null)) return null;

  const products = await prisma.product.findMany({
    where: { id: { in: ids as number[] } },
    select: {
      id: true,
      name: true,
      deviceModelId: true,
      category: { select: { name: true, slug: true } },
      brand: { select: { name: true, makerName: true } },
      maker: { select: { name: true } },
      deviceModel: {
        select: { brand: true, name: true, series: { select: { id: true, slug: true, brand: { select: { slug: true, category: { select: { slug: true } } } } } } },
      },
      variants: { select: { reference: true, serialNumber: true, options: true } },
    },
  });
  // Un produit disparu entre les deux lectures : on ne sait plus où il était.
  if (products.length !== ids.length) return null;

  const models = await prisma.deviceModel.findMany({ select: { name: true } });
  // Le même texte que celui de la recherche (variantSearch.service.ts), toutes variantes réunies.
  const texts = products.flatMap((product) =>
    product.variants.map((variant) =>
      [product.name, variant.reference, variant.serialNumber, product.category.name, product.brand?.name, product.brand?.makerName, product.deviceModel?.brand, product.deviceModel?.name, product.maker?.name, ...Object.values(variant.options as Record<string, string>)]
        .filter(Boolean)
        .join(" "),
    ),
  );
  const series = products.flatMap((product) => (product.deviceModel?.series ? [product.deviceModel.series] : []));
  return {
    products: products.map((product) => product.id),
    categories: [...new Set(products.map((product) => product.category.slug))],
    series: [...new Set(series.map((one) => `${one.brand.category.slug}/${one.brand.slug}/${one.slug}`))],
    seriesIds: [...new Set(series.map((one) => one.id))],
    modelIds: products.flatMap((product) => product.deviceModelId ?? []),
    count: rows.filter((row) => row.id > since).length,
    queries: models.map((model) => model.name).filter((name) => texts.some((text) => searchFinds(text, name))),
  };
}
