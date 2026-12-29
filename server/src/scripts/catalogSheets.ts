// Publie une fiche sans variante (donc « Pas disponible », sans prix) pour chaque modèle de catalog-sheets.ts
// qui n'a aucun produit. Une fiche existante sans aucune caractéristique reçoit les siennes ; le reste n'est jamais modifié.
//   npm run catalog:sheets              → liste ce qui serait créé
//   npm run catalog:sheets -- --apply   → écrit
import { prisma } from "../config/db.js";
import { CATALOG_SHEETS } from "./catalog-sheets.js";
import { productNameOf, uniqueProductSlug } from "./import/catalog.js";
import { describe } from "./lib/fillNew.js";

const apply = process.argv.includes("--apply");

try {
  for (const [key, sheet] of Object.entries(CATALOG_SHEETS)) {
    const [maker, modelName] = key.split("|") as [string, string];
    const model = await prisma.deviceModel.findFirst({
      where: { brand: maker, name: modelName },
      select: { id: true, kind: true, products: { select: { id: true, name: true, specs: true } } },
    });
    const brand = model && (await prisma.brand.findFirst({ where: { makerName: maker, category: { kind: model.kind } }, select: { id: true, categoryId: true } }));
    if (!model || !brand || model.kind === "watch") {
      console.log(`Modèle ou marque introuvable : ${key}`);
      continue;
    }
    if (model.products.length > 0) {
      for (const product of model.products) {
        if (Object.keys(product.specs as object).length > 0) continue;
        if (apply) await prisma.product.update({ where: { id: product.id }, data: { specs: sheet.specs } });
        console.log(`${apply ? "Complétée" : "À compléter"} : ${product.name}`);
      }
      continue;
    }
    const name = productNameOf(maker, modelName);
    if (apply) {
      await prisma.product.create({
        data: {
          name,
          slug: await uniqueProductSlug(prisma, name),
          description: describe({ blurb: sheet.blurb, stock: 0 }, model.kind, sheet.specs),
          categoryId: brand.categoryId,
          brandId: brand.id,
          deviceModelId: model.id,
          specs: sheet.specs,
          status: "published",
        },
      });
    }
    console.log(`${apply ? "Créée" : "À créer"} : ${name}`);
  }
} finally {
  await prisma.$disconnect();
}
