// Range en séries les modèles qui n'en ont pas encore, sans rien effacer :
//   npm run series:fill              → simulation : tout est fait puis annulé
//   npm run series:fill -- --apply   → écrit, en une seule transaction
import { prisma } from "../config/db.js";
import { fillSeries } from "./lib/series.js";

const apply = process.argv.includes("--apply");
// « iPhone 17 Air » double « iPhone Air » : laissé hors série tant que le gérant ne l'a pas supprimé.
const LEFT_OUT = ["iPhone 17 Air"];

class Simulation extends Error {}

let report = { created: 0, assigned: 0 };
try {
  await prisma.$transaction(
    async (tx) => {
      const models = await tx.deviceModel.findMany({ where: { seriesId: null, name: { notIn: LEFT_OUT } }, select: { id: true } });
      report = await fillSeries(tx, models.map((model) => model.id));
      if (!apply) throw new Simulation();
    },
    { timeout: 120_000 },
  );
} catch (error) {
  if (!(error instanceof Simulation)) throw error;
} finally {
  await prisma.$disconnect();
}
console.log(`${apply ? "Écrit" : "Simulation, rien n'est écrit"} : ${report.created} séries créées, ${report.assigned} modèles rangés.`);
