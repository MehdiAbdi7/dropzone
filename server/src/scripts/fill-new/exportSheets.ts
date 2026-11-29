// Ecrit en JSON les caracteristiques des PC de fill:new (nom du modele -> lignes), pour les envoyer par l'API du back-office.
// Usage : npx tsx src/scripts/fill-new/exportSheets.ts <fichier de sortie>
import { writeFileSync } from "node:fs";
import { HP_AND_LENOVO } from "./laptopsHpLenovo.js";
import { OTHERS } from "./laptopsOthers.js";

const out = process.argv[2];
if (!out) {
  throw new Error("Donnez le fichier de sortie en argument.");
}
const sheets: Record<string, Record<string, string>> = {};
for (const row of [...HP_AND_LENOVO, ...OTHERS]) {
  // Les options ne sont pas des caracteristiques : la fiche les montre quand elles n'ont qu'une valeur (fixedOptions).
  sheets[row.name] = row.specs;
}
writeFileSync(out, `window.__sheets = ${JSON.stringify(sheets)};\n`);
console.log(Object.keys(sheets).length, "modeles ecrits");
