// Corrige les descriptions des produits déjà en base (voir lib/tidyDescription.ts). Seule la description change.
//   npm run descriptions:tidy              → simulation : liste ce qui changerait
//   npm run descriptions:tidy -- --apply   → écrit, en une seule transaction
import { prisma } from "../config/db.js";
import { tidyDescription } from "./lib/tidyDescription.js";

const apply = process.argv.includes("--apply");

try {
  const products = await prisma.product.findMany({ select: { id: true, name: true, description: true, specs: true } });
  const changes = products.flatMap((product) => {
    const specs = (product.specs ?? {}) as Record<string, string>;
    const next = tidyDescription(product.description, specs["Système"]);
    return next === product.description ? [] : [{ id: product.id, name: product.name, description: next }];
  });
  for (const change of changes) {
    console.log(`- ${change.name}\n  ${change.description}`);
  }
  if (apply) {
    // Une transaction « interactive » : la seule qui accepte un délai. Les 5 secondes par défaut sont trop courtes pour
    // des centaines de mises à jour vers une base distante.
    await prisma.$transaction(
      async (tx) => {
        for (const change of changes) {
          await tx.product.update({ where: { id: change.id }, data: { description: change.description } });
        }
      },
      { timeout: 600_000, maxWait: 20_000 },
    );
    console.log(`Écrit : ${changes.length} descriptions corrigées.`);
  } else {
    console.log(`Simulation, rien n'est écrit : ${changes.length} descriptions à corriger. Relance avec -- --apply pour écrire.`);
  }
} finally {
  await prisma.$disconnect();
}
