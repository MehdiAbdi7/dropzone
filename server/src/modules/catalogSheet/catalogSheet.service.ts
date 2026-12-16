import { prisma } from "../../config/db.js";

// Tout le catalogue pour la feuille imprimée (07/12) : chaque produit avec sa place (catégorie, marque, série, modèle) et
// toutes ses variantes, brouillons compris (la feuille choisit de les montrer ou non). Une seule requête : le front compose la
// feuille et la sélection. Le prix d'achat est dans la réponse ; c'est `adminAccess` qui le retire pour un non-admin.
export async function getCatalogSheet() {
  const products = await prisma.product.findMany({
    include: {
      category: { select: { id: true, name: true } },
      brand: { select: { id: true, name: true } },
      maker: { select: { name: true } },
      deviceModel: { select: { id: true, name: true, series: { select: { id: true, name: true } } } },
      variants: { orderBy: { id: "asc" } },
    },
    orderBy: [{ category: { name: "asc" } }, { name: "asc" }],
  });
  return products.map((product) => ({
    id: product.id,
    name: product.name,
    status: product.status,
    category: product.category,
    brand: product.brand,
    // La marque d'un accessoire dans son type (Anker dans Chargeurs).
    maker: product.maker?.name ?? null,
    series: product.deviceModel?.series ?? null,
    model: product.deviceModel ? { id: product.deviceModel.id, name: product.deviceModel.name } : null,
    // La fiche technique du produit (écran, puce, processeur…), pour l'export détaillé du stock (16/12).
    specs: product.specs,
    variants: product.variants.map((variant) => ({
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
    })),
  }));
}
