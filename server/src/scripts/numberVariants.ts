// Donne une référence (le code-barres de l'étiquette) à chaque variante qui n'en a pas : « SMART0894 » pour un smartphone,
// « 51058 » pour un PC. Les références déjà posées ne bougent pas.
//   npm run variants:number              → simulation : le plan s'affiche, rien n'est écrit
//   npm run variants:number -- --apply   → écrit
//
// ATTENTION : l'API locale lit la base Neon (celle de la boutique en ligne). Ce script y écrit donc aussi.
// Avant `--apply`, crée une branche de sauvegarde dans Neon. Le serveur affiche la base visée ci-dessous.
import { prisma } from "../config/db.js";
import { NUMBERING, numberVariants } from "./lib/numberVariants.js";

const apply = process.argv.includes("--apply");

// Le nom de l'hôte de la base seulement (jamais l'identifiant ni le mot de passe) : on voit si c'est Neon ou ta base locale.
const target = (() => {
  try {
    return new URL(process.env.DATABASE_URL ?? "").hostname;
  } catch {
    return "inconnue";
  }
})();

try {
  console.log(`Base visée : ${target}`);
  const plan = await numberVariants(prisma, { apply });
  console.log(apply ? `Écrit : ${plan.length} variantes numérotées` : `Simulation, rien n'est écrit : ${plan.length} variantes recevraient une référence`);
  for (const kind of Object.keys(NUMBERING) as (keyof typeof NUMBERING)[]) {
    const mine = plan.filter((item) => item.kind === kind);
    if (mine.length === 0) continue;
    console.log(`  ${kind} : ${mine.length}, de ${mine[0].reference} à ${mine[mine.length - 1].reference}`);
  }
  if (!apply) console.log("Relance avec --apply pour écrire (après une sauvegarde Neon).");
} finally {
  await prisma.$disconnect();
}
