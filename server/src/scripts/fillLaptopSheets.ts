// Ajoute le detail des fiches techniques des PC portables (29/11) : voir fill-new/laptopSheets.ts.
//   npm run fill:sheets            -> essai a blanc : le rapport s'affiche, rien n'est ecrit
//   npm run fill:sheets -- --apply -> ecrit pour de bon, en une seule transaction
// Ne touche QUE `products.specs`, et seulement les lignes qui manquent : jamais une valeur deja saisie, ni un prix, ni un
// stock, ni une variante, ni une photo. Rejouable. La base visee est celle de server/.env (Neon).
// Pourquoi pas l'API du back-office : elle refuse d'enregistrer un produit dont une occasion n'a pas dit si elle a sa boite.
import { prisma } from "../config/db.js";
import { FIXED } from "./fill-new/laptopsFixed.js";
import { HP_AND_LENOVO } from "./fill-new/laptopsHpLenovo.js";
import { OTHERS } from "./fill-new/laptopsOthers.js";

const apply = process.argv.includes("--apply");
const SPEC_LINES_MAX = 24;

async function main() {
  const sheets = new Map<string, Record<string, string>>();
  // Une fiche détaillée l'emporte sur le poids et les prises écrits à part.
  for (const row of [...FIXED, ...HP_AND_LENOVO, ...OTHERS]) {
    sheets.set(row.name, { ...sheets.get(row.name), ...row.specs });
  }
  const products = await prisma.product.findMany({
    where: { category: { kind: "laptop" }, deviceModel: { isNot: null } },
    select: { id: true, name: true, specs: true, deviceModel: { select: { name: true } } },
    orderBy: { id: "asc" },
  });

  // 1. On calcule tout, sans rien ecrire. 2. Avec --apply, on envoie les mises a jour en un seul lot : un lot (tableau) est
  // atomique comme une transaction, mais n'a pas le delai de 5 s des transactions interactives, trop court vers Neon (P2028).
  let linesAdded = 0;
  const untouched: string[] = [];
  const tooLong: string[] = [];
  const updates: ReturnType<typeof prisma.product.update>[] = [];
  for (const product of products) {
    const sheet = product.deviceModel ? sheets.get(product.deviceModel.name) : undefined;
    if (!sheet) {
      untouched.push(product.name);
      continue;
    }
    const current = (product.specs ?? {}) as Record<string, string>;
    const added = Object.entries(sheet).filter(([key]) => !(key in current));
    if (added.length === 0) {
      continue;
    }
    const next = { ...current, ...Object.fromEntries(added) };
    if (Object.keys(next).length > SPEC_LINES_MAX) {
      tooLong.push(product.name);
      continue;
    }
    updates.push(prisma.product.update({ where: { id: product.id }, data: { specs: next } }));
    linesAdded += added.length;
  }
  const updated = updates.length;
  if (apply) {
    await prisma.$transaction(updates);
  }

  console.log(`${apply ? "ECRIT" : "ESSAI A BLANC (rien n'est ecrit)"} : ${updated} PC completes, ${linesAdded} lignes ajoutees`);
  console.log(`Sans fiche dans les scripts : ${untouched.length}`);
  if (tooLong.length > 0) {
    console.log(`Passeraient ${SPEC_LINES_MAX} lignes, ignores : ${tooLong.join(", ")}`);
  }
  if (!apply) {
    console.log("Relancez avec --apply pour ecrire.");
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
