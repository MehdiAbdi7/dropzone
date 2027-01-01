// Complète les fiches techniques des produits (29/11 pour les PC, 01/01 pour les téléphones et tablettes).
//   npm run fill:sheets            -> essai à blanc : le rapport s'affiche, rien n'est écrit
//   npm run fill:sheets -- --apply -> écrit pour de bon, en une seule transaction
//   npm run fill:sheets -- --ram   -> la RAM seulement : celle des appareils et les valeurs de la liste, aucune fiche, rien de retiré
// Touche `products.specs` et la RAM des téléphones et tablettes, jamais un prix, un stock ou une photo. Une valeur déjà saisie reste,
// sauf si la nouvelle la précise ou si l'appareil en vente la contredit (voir completeSheet). Rejouable.
// La base visée est celle de server/.env (Neon), sauf si DATABASE_URL est donnée.
// Pourquoi pas l'API du back-office : elle refuse d'enregistrer un produit dont une occasion n'a pas dit si elle a sa boîte.
import { prisma } from "../config/db.js";
import { FIXED } from "./fill-new/laptopsFixed.js";
import { HP_AND_LENOVO } from "./fill-new/laptopsHpLenovo.js";
import { OTHERS } from "./fill-new/laptopsOthers.js";
import { MOBILES } from "./fill-new/mobileSheets.js";
import { STOCK_LAPTOPS } from "./fill-new/stockLaptops.js";
import { completeSheet } from "./lib/completeSheet.js";
import { isFullRam, LAPTOP_RAM } from "../utils/laptopRam.js";
import type { DeviceKind } from "./stock/parseList.js";

const apply = process.argv.includes("--apply");
const ramOnly = process.argv.includes("--ram");
const SPEC_LINES_MAX = 24;

async function main() {
  const sheets = new Map<string, Record<string, string>>();
  // Une fiche détaillée l'emporte sur le poids et les prises écrits à part, et le relevé de janvier sur les deux.
  for (const row of [...FIXED, ...HP_AND_LENOVO, ...OTHERS, ...STOCK_LAPTOPS, ...MOBILES]) {
    sheets.set(row.name, { ...sheets.get(row.name), ...row.specs });
  }
  const products = await prisma.product.findMany({
    where: { category: { kind: { in: ["laptop", "phone", "tablet"] } }, deviceModel: { isNot: null } },
    select: {
      id: true,
      name: true,
      specs: true,
      category: { select: { kind: true } },
      deviceModel: { select: { name: true } },
      variants: { select: { id: true, stock: true, options: true } },
    },
    orderBy: { name: "asc" },
  });
  const unknown = [...STOCK_LAPTOPS, ...MOBILES].filter(({ name }) => !products.some(({ deviceModel }) => deviceModel?.name === name));

  // 1. On calcule tout, sans rien écrire. 2. Avec --apply, on écrit dans une seule transaction, avec un délai de 2 minutes : les
  // 5 s par défaut sont trop courtes vers Neon, même pour un lot (P2028, 27/12).
  const tooLong: string[] = [];
  const sheetsToWrite: { id: number; specs: Record<string, string> }[] = [];
  const ramToWrite: { id: number; options: Record<string, string> }[] = [];
  for (const product of products) {
    const done = completeSheet(
      {
        kind: product.category.kind as DeviceKind,
        model: product.deviceModel!.name,
        specs: (product.specs ?? {}) as Record<string, string>,
        variants: product.variants.map((variant) => ({ ...variant, options: variant.options as Record<string, string> })),
      },
      sheets.get(product.deviceModel!.name),
    );
    if (Object.keys(done.specs).length > SPEC_LINES_MAX) {
      tooLong.push(product.name);
      continue;
    }
    if (!ramOnly && done.added.length + done.corrected.length > 0) sheetsToWrite.push({ id: product.id, specs: done.specs });
    ramToWrite.push(...done.ram);
    if (!ramOnly && done.added.length > 0) console.log(`${product.name} : + ${done.added.join(", ")}`);
    for (const line of ramOnly ? [] : done.corrected) console.log(`${product.name} : CORRIGÉ ${line}`);
    for (const { options, from } of done.ram) console.log(`${product.name} ${options.Stockage ?? ""} : RAM ${from ? `CORRIGÉE ${from} → ` : "+ "}${options.RAM}`);
  }
  // La liste « RAM » du back-office : les vraies valeurs d'un PC, à la place des tailles seules (les téléphones n'en ont plus besoin).
  const listed = await prisma.choice.findMany({ where: { group: "ram" }, orderBy: { id: "asc" }, select: { id: true, label: true, listId: true } });
  const ramToAdd = LAPTOP_RAM.filter((label) => !listed.some((choice) => choice.label === label));
  const ramToRemove = ramOnly ? [] : listed.filter(({ label }) => !isFullRam(label));
  const listId = listed[0]?.listId ?? (await prisma.choiceList.findFirst({ where: { group: "ram" }, select: { id: true } }))?.id;
  console.log(`Liste RAM : + ${ramToAdd.length} valeurs, retirées : ${ramToRemove.map(({ label }) => label).join(", ") || "aucune"}`);
  if (apply) {
    await prisma.$transaction(
      async (tx) => {
        for (const { id, specs } of sheetsToWrite) await tx.product.update({ where: { id }, data: { specs } });
        for (const { id, options } of ramToWrite) await tx.productVariant.update({ where: { id }, data: { options } });
        if (listId) await tx.choice.createMany({ data: ramToAdd.map((label) => ({ group: "ram" as const, listId, label })), skipDuplicates: true });
        await tx.choice.deleteMany({ where: { id: { in: ramToRemove.map(({ id }) => id) } } });
      },
      { timeout: 120_000 },
    );
  }

  console.log(`${apply ? "ÉCRIT" : "ESSAI À BLANC (rien n'est écrit)"} : ${sheetsToWrite.length} fiches, RAM de ${ramToWrite.length} variantes`);
  if (unknown.length > 0) console.log(`Fiches sans produit du même nom : ${unknown.map(({ name }) => name).join(", ")}`);
  if (tooLong.length > 0) console.log(`Passeraient ${SPEC_LINES_MAX} lignes, ignorés : ${tooLong.join(", ")}`);
  if (!apply) console.log("Relancez avec --apply pour écrire.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
