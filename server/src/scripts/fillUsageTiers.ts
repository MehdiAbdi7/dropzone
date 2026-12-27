// Propose la gamme de chaque configuration de PC dans ses usages (voir lib/usageTiers.ts).
//   npm run usage:tiers                      -> essai à blanc : le tableau s'affiche, rien n'est écrit
//   npm run usage:tiers -- --csv=fichier.csv -> le même tableau dans un fichier (Excel)
//   npm run usage:tiers -- --apply           -> écrit pour de bon, en un seul lot
// N'écrit QUE `product_variants.usage`, et seulement là où il est vide : une gamme déjà choisie n'est jamais remplacée.
// La base visée est celle de server/.env (Neon).
import { writeFileSync } from "node:fs";
import { prisma } from "../config/db.js";
import { proposeTier } from "./lib/usageTiers.js";

const apply = process.argv.includes("--apply");
const csv = process.argv.find((arg) => arg.startsWith("--csv="))?.slice("--csv=".length);

async function main() {
  const variants = await prisma.productVariant.findMany({
    where: { product: { category: { kind: "laptop" } } },
    select: { id: true, reference: true, options: true, usage: true, product: { select: { name: true, specs: true } } },
    orderBy: [{ product: { name: "asc" } }, { id: "asc" }],
  });

  const rows: string[][] = [];
  const updates: { id: number; usage: string }[] = [];
  const missing: string[] = [];
  let kept = 0;
  for (const variant of variants) {
    const specs = (variant.product.specs ?? {}) as Record<string, string>;
    const options = (variant.options ?? {}) as Record<string, string>;
    const read = (name: string) => options[name] ?? specs[name] ?? null;
    const usages = (specs.Usage ?? "").split(" · ").map((part) => part.split(" : ")[0].trim()).filter(Boolean);
    if (usages.length === 0) continue;
    if (variant.usage) {
      kept += 1;
      continue;
    }
    const config = { cpu: read("Processeur"), ram: read("RAM"), gpu: read("Carte graphique"), weight: read("Poids") };
    const proposed = usages.map((usage) => ({ usage, tier: proposeTier(usage, config) }));
    const value = proposed.flatMap(({ usage, tier }) => (tier ? [`${usage} : ${tier}`] : [])).join(" · ");
    for (const { usage, tier } of proposed) {
      if (!tier) missing.push(`${variant.product.name} (${variant.reference}) : ${usage}`);
    }
    rows.push([variant.product.name, variant.reference ?? "", config.cpu ?? "?", config.ram ?? "?", config.gpu ?? "intégrée", ...[proposed.map(({ usage, tier }) => `${usage} : ${tier ?? "à choisir"}`).join(" · ")]]);
    if (value) updates.push({ id: variant.id, usage: value });
  }

  const head = ["PC", "Référence", "Processeur", "RAM", "Carte graphique", "Gammes proposées"];
  if (csv) {
    writeFileSync(csv, "﻿" + [head, ...rows].map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(";")).join("\r\n"));
  } else {
    for (const row of rows) console.log(row.join(" | "));
  }
  if (apply) {
    // Délai de 2 minutes : les 5 s par défaut sont trop courtes vers Neon (P2028).
    await prisma.$transaction(
      async (tx) => {
        for (const { id, usage } of updates) await tx.productVariant.update({ where: { id }, data: { usage } });
      },
      { timeout: 120_000 },
    );
  }
  console.log(`${apply ? "ÉCRIT" : "ESSAI À BLANC (rien n'est écrit)"} : ${updates.length} configurations, ${kept} déjà réglées, ${missing.length} usages sans proposition`);
  if (missing.length > 0) console.log(missing.join("\n"));
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
