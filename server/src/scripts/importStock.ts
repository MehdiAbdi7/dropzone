// Remplit le stock d'appareils depuis la liste du magasin (modele-produits.csv).
//   npm run stock:import -- liste.csv                      → simulation : tout est fait puis annulé, le rapport s'affiche
//   npm run stock:import -- liste.csv --apply              → ajoute la liste au stock (un arrivage)
//   npm run stock:import -- liste.csv --replace --apply    → vide d'abord le stock de téléphones, PC et tablettes
// Les accessoires et les fiches existantes ne sont jamais touchés. Une seule erreur dans la liste : rien n'est écrit.
import { readFileSync } from "node:fs";
import { prisma } from "../config/db.js";
import { env } from "../config/env.js";
import { parseStockList } from "./stock/parseList.js";
import { StockListError, type StockReport, writeStock } from "./stock/writeStock.js";

const args = process.argv.slice(2);
const file = args.find((arg) => !arg.startsWith("--"));
const apply = args.includes("--apply");
const replace = args.includes("--replace");
if (!file) {
  console.error("Donne le fichier : npm run stock:import -- liste.csv [--replace] [--apply]");
  process.exit(1);
}

class Simulation extends Error {
  constructor(readonly report: StockReport) {
    super("simulation");
  }
}

function print(report: StockReport) {
  const { phone, tablet, laptop } = report.removed;
  if (replace) {
    console.log(`Supprimé : ${phone + tablet + laptop} variantes (${phone} smartphones, ${tablet} tablettes, ${laptop} PC), ${report.removedMedia} photos ou stories de variantes`);
  }
  console.log(`Créé : ${report.created.length} variantes`);
  for (const item of report.created) {
    const options = Object.values(item.options).join(" · ");
    console.log(`  ${item.reference}  ${item.model}  ${item.condition === "new" ? "NEUF" : "occasion"}  ${options}  x${item.stock}  vente ${item.price}  achat ${item.purchasePrice}`);
  }
  console.log(`Fiches créées (${report.newModels.length}) : ${report.newModels.join(", ") || "aucune"}`);
  console.log(`Marques créées : ${report.newBrands.join(", ") || "aucune"}`);
  console.log(`Valeurs ajoutées aux listes : ${report.newChoices.join(", ") || "aucune"}`);
  console.log(`À vérifier (${report.assumed.length}) :`);
  for (const { line, message } of report.assumed) console.log(`  ligne ${line} : ${message}`);
  console.log(`Fiches sans variante à la fin : ${report.withoutVariant}`);
}

const { rows, errors } = parseStockList(readFileSync(file, "utf8"));
console.log(`Base : ${new URL(env.DATABASE_URL).hostname} · ${rows.length} lignes lues · ${replace ? "REMPLACE le stock d'appareils" : "ajoute au stock"}`);
try {
  // Les erreurs de lecture et celles de la base sont dites ensemble : le gérant corrige sa liste en une fois.
  const report = await prisma.$transaction(
    async (tx) => {
      const result = await writeStock(tx, rows, { replace });
      if (errors.length > 0) throw new StockListError(errors);
      if (!apply) throw new Simulation(result);
      return result;
    },
    { timeout: 300_000, maxWait: 20_000 },
  );
  print(report);
  console.log("Écrit.");
} catch (error) {
  if (error instanceof Simulation) {
    print(error.report);
    console.log("Simulation : rien n'est écrit. Relance avec --apply pour écrire.");
  } else if (error instanceof StockListError) {
    const all = [...new Map([...errors, ...error.errors].map((e) => [`${e.line}|${e.message}`, e])).values()].sort((a, b) => a.line - b.line);
    console.error(`${all.length} erreurs dans la liste, rien n'est écrit :`);
    for (const { line, message } of all) console.error(`  ligne ${line} : ${message}`);
    process.exitCode = 1;
  } else {
    throw error;
  }
} finally {
  await prisma.$disconnect();
}
