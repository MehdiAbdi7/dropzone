import { prisma } from "../../config/db.js";

// L'arbre marque, série, modèle de la page Pièces (03/12) : les modèles du Catalogue rangés dans une série, comme dans la
// Boutique. Servi avec les pièces, parce que le technicien n'a pas accès au Catalogue. Une marque ou une série sans
// modèle n'y est pas : elle ne mènerait à rien.
export async function listPartDevices() {
  const withModels = { models: { some: {} } };
  const brands = await prisma.brand.findMany({
    where: { series: { some: withModels } },
    orderBy: [{ categoryId: "asc" }, { position: "asc" }, { id: "asc" }],
    select: {
      id: true,
      name: true,
      category: { select: { name: true, kind: true } },
      series: {
        where: withModels,
        orderBy: { id: "asc" },
        select: { id: true, name: true, models: { orderBy: [{ seriesPosition: "asc" }, { id: "asc" }], select: { id: true, name: true } } },
      },
    },
  });
  return brands.map(({ category, ...brand }) => ({ ...brand, category: category.name, kind: category.kind }));
}
