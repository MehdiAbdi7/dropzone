// Une référence par appareil (27/12) pour le stock déjà en base.
//   npm run units:assign              → simulation : tout est fait puis annulé, la liste s'affiche
//   npm run units:assign -- --apply   → écrit, en une seule transaction
// À lancer APRÈS la mise en ligne du nouveau code : l'ancienne API vend sans connaître les appareils.
import { prisma } from "../config/db.js";
import { type AssignReport, assignUnits } from "./lib/assignUnits.js";

const apply = process.argv.includes("--apply");

class Simulation extends Error {
  constructor(public report: AssignReport) {
    super("simulation");
  }
}

function print(report: AssignReport, written: boolean) {
  for (const line of report) {
    console.log(`${line.product} (${line.variant}) : ${line.references.join(", ")}`);
  }
  const devices = report.reduce((sum, line) => sum + line.references.length, 0);
  console.log(`${written ? "Écrit" : "Simulation, rien n'est écrit"} : ${devices} références pour ${report.length} variantes.`);
  if (!written) {
    console.log("Relance avec --apply pour écrire.");
  }
}

try {
  const report = await prisma.$transaction(
    async (tx) => {
      const result = await assignUnits(tx);
      if (!apply) {
        throw new Simulation(result);
      }
      return result;
    },
    { timeout: 120_000 },
  );
  print(report, true);
} catch (error) {
  if (!(error instanceof Simulation)) {
    throw error;
  }
  print(error.report, false);
} finally {
  await prisma.$disconnect();
}
