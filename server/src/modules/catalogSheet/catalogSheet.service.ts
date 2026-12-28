import { prisma } from "../../config/db.js";
import type { Prisma } from "../../generated/prisma/client.js";

// La place d'un produit dans le catalogue : catégorie, marque, série, modèle.
export const placeInclude = {
  category: { select: { id: true, name: true } },
  brand: { select: { id: true, name: true } },
  maker: { select: { name: true } },
  deviceModel: { select: { id: true, name: true, series: { select: { id: true, name: true } } } },
} satisfies Prisma.ProductInclude;

export const placeOf = (product: Prisma.ProductGetPayload<{ include: typeof placeInclude }>) => ({
  id: product.id,
  name: product.name,
  status: product.status,
  category: product.category,
  brand: product.brand,
  // La marque d'un accessoire dans son type (Anker dans Chargeurs).
  maker: product.maker?.name ?? null,
  series: product.deviceModel?.series ?? null,
  model: product.deviceModel ? { id: product.deviceModel.id, name: product.deviceModel.name } : null,
});

// La fiche complète d'une variante.
export const variantSheet = (variant: Prisma.ProductVariantGetPayload<object>) => ({
  id: variant.id,
  reference: variant.reference,
  options: variant.options,
  condition: variant.condition,
  grade: variant.grade,
  batteryHealth: variant.batteryHealth,
  price: variant.price,
  purchasePrice: variant.purchasePrice,
  stock: variant.stock,
  status: variant.status,
  warrantyMonths: variant.warrantyMonths,
  origin: variant.origin,
  withBox: variant.withBox,
  replacedParts: variant.replacedParts,
  // Les pièces changées qui ne sont pas d'origine, et l'IMEI ou le numéro de série (export détaillé du stock, 16/12).
  compatibleParts: variant.compatibleParts,
  serialNumber: variant.serialNumber,
  defects: variant.defects,
  limitations: variant.limitations,
  details: variant.details,
});

// Tout le catalogue pour la feuille imprimée (07/12) : chaque produit avec sa place (catégorie, marque, série, modèle) et
// toutes ses variantes, brouillons compris (la feuille choisit de les montrer ou non). Une seule requête : le front compose la
// feuille et la sélection. Le prix d'achat est dans la réponse ; c'est `adminAccess` qui le retire pour un non-admin.
export async function getCatalogSheet() {
  const products = await prisma.product.findMany({
    include: { ...placeInclude, variants: { orderBy: { id: "asc" }, include: { units: { where: { available: true }, orderBy: { id: "asc" }, select: { reference: true, origin: true } } } } },
    orderBy: [{ category: { name: "asc" } }, { name: "asc" }],
  });
  // `references` : une par appareil encore en stock (27/12) ; vide pour ce qui n'en a qu'une (accessoire, stock d'avant).
  return products.map((product) => ({
    ...placeOf(product),
    // Un lot de plusieurs pays (28/12) : « Europe 4, Canada 2 » dans sa colonne, et le pays à côté de chaque référence.
    variants: product.variants.map((variant) => {
      const counts = new Map<string, number>();
      for (const unit of variant.units) if (!variant.origin && unit.origin) counts.set(unit.origin, (counts.get(unit.origin) ?? 0) + 1);
      const sheet = variantSheet(variant);
      return {
        ...sheet,
        origin: counts.size > 0 ? [...counts].map(([origin, quantity]) => `${origin} ${quantity}`).join(", ") : sheet.origin,
        references: variant.units.map((unit) => (!variant.origin && unit.origin ? `${unit.reference} (${unit.origin})` : unit.reference)),
      };
    }),
  }));
}
