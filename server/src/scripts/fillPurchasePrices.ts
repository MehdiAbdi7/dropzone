// Remplit le prix d'achat de chaque variante qui n'en a pas, d'après son prix de vente (voir lib/estimatePurchasePrice.ts).
// Un prix d'achat déjà saisi n'est jamais touché, ni le bénéfice des ventes passées (chaque ligne vendue a figé le sien).
//   npm run costs:fill              → simulation : résumé par catégorie et quelques exemples
//   npm run costs:fill -- --apply   → écrit, en une seule transaction
//
// ATTENTION : depuis le PC, ce script écrit dans la base Neon (celle de la boutique en ligne). Avant `--apply`, crée une
// branche de sauvegarde dans Neon.
import { prisma } from "../config/db.js";
import { estimatePurchasePrice } from "./lib/estimatePurchasePrice.js";

const apply = process.argv.includes("--apply");
const formatDA = (value: number) => `${value.toLocaleString("fr-FR")} DA`;

try {
  const variants = await prisma.productVariant.findMany({
    where: { purchasePrice: null },
    select: {
      id: true,
      reference: true,
      price: true,
      stock: true,
      condition: true,
      product: { select: { name: true, category: { select: { name: true, kind: true } } } },
    },
    orderBy: { id: "asc" },
  });
  const changes = variants.map((variant) => ({
    ...variant,
    purchasePrice: estimatePurchasePrice(variant.price, variant.product.category.kind, variant.condition),
  }));

  // Le résumé par catégorie et par état, avec trois exemples chacun : de quoi juger les marges sans lire 700 lignes.
  const groups = new Map<string, typeof changes>();
  for (const change of changes) {
    const group = `${change.product.category.name}, ${change.condition === "new" ? "neuf" : "occasion"}`;
    groups.set(group, [...(groups.get(group) ?? []), change]);
  }
  for (const [group, rows] of groups) {
    console.log(`\n${group} : ${rows.length} variantes`);
    for (const row of rows.slice(0, 3)) {
      const margin = Math.round(((row.price - row.purchasePrice) / row.price) * 100);
      console.log(`  ${row.reference}  ${row.product.name} : vendu ${formatDA(row.price)}, acheté ${formatDA(row.purchasePrice)} (marge ${margin} %)`);
    }
  }
  const stockValue = changes.reduce((sum, change) => sum + change.purchasePrice * change.stock, 0);
  console.log(`\nValeur d'achat du stock concerné : ${formatDA(stockValue)}`);

  if (apply) {
    // `purchasePrice: null` dans le filtre : un prix saisi dans le back-office pendant que le script tourne n'est pas écrasé.
    // Une transaction « interactive » pour régler le délai : les 5 secondes par défaut sont trop courtes vers Neon.
    const written = await prisma.$transaction(
      async (tx) => {
        let count = 0;
        for (const change of changes) {
          const result = await tx.productVariant.updateMany({
            where: { id: change.id, purchasePrice: null },
            data: { purchasePrice: change.purchasePrice },
          });
          count += result.count;
        }
        return count;
      },
      { timeout: 600_000, maxWait: 20_000 },
    );
    console.log(`Écrit : ${written} prix d'achat remplis.`);
  } else {
    console.log(`Simulation, rien n'est écrit : ${changes.length} prix d'achat à remplir. Relance avec -- --apply pour écrire (après une sauvegarde Neon).`);
  }
} finally {
  await prisma.$disconnect();
}
