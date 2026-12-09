import { z } from "zod";

// Le numéro d'une commande « 061226-01 » (le jour, puis le numéro du jour) et d'une réparation « R-061226-01 » (06/12).
// Il est écrit par la base (migration `references`, colonne `reference`). Ici on relit ce qu'une personne a saisi,
// pour le suivi et la recherche : tiret, espace ou rien, « r » en minuscule.
// Une vente faite sans réseau (09/12) porte le numéro de son téléphone : « 061226-H2-03 » (3e vente du téléphone H2).
const SAISIE = /^(r[-\s]?)?(\d{6})[-\s]?(?:h(\d{1,4})[-\s]?)?(\d{2,4})$/i;
// L'ancien numéro (1042, R-1001) reste accepté : un bon déjà imprimé ne devient pas inutile.
const ANCIEN = /^(?:r[-\s]?)?(\d+)$/i;
const MAX_INTEGER = 2_147_483_647; // au-delà, PostgreSQL répondrait par une erreur

// Rend le numéro tel qu'il est gardé en base, ou `null` si le texte n'y ressemble pas.
export function readReference(text: string): string | null {
  const match = SAISIE.exec(text.trim());
  if (!match) return null;
  const [, repair, day, device, daily] = match;
  return `${repair ? "R-" : ""}${day}-${device ? `H${Number(device)}-` : ""}${String(Number(daily)).padStart(2, "0")}`;
}

function readOldNumber(text: string): number | null {
  const digits = ANCIEN.exec(text.trim())?.[1];
  const number = Number(digits);
  return digits !== undefined && number >= 1 && number <= MAX_INTEGER ? number : null;
}

// Les conditions de recherche d'une commande pour un texte saisi (aucune si ce n'est pas un numéro).
export function numberFilters(text: string): ({ reference: string } | { number: number })[] {
  const reference = readReference(text);
  const number = readOldNumber(text);
  return [...(reference ? [{ reference }] : []), ...(number ? [{ number }] : [])];
}

// Dans l'atelier, le « R- » peut être oublié : « 061226-01 » désigne la réparation R-061226-01.
const asRepair = (reference: string) => (reference.startsWith("R-") ? reference : `R-${reference}`);

export function matchesRepairNumber(repair: { number: number; reference: string }, text: string): boolean {
  const reference = readReference(text);
  return (reference !== null && repair.reference === asRepair(reference)) || repair.number === readOldNumber(text);
}

// Le numéro saisi dans un suivi ou une recherche de garantie, changé en condition Prisma.
export type WantedNumber = { reference: string } | { number: number };

const wantedNumber = (normalize: (reference: string) => string) =>
  z.union([z.number(), z.string()], { error: "Indiquez le numéro" }).transform((value, context): WantedNumber => {
    const text = String(value);
    const reference = readReference(text);
    if (reference) return { reference: normalize(reference) };
    const number = readOldNumber(text);
    if (number) return { number };
    context.addIssue({ code: "custom", message: "Ce numéro n'est pas reconnu (exemple : 061226-01)" });
    return z.NEVER;
  });

export const orderNumberInput = wantedNumber((reference) => reference);
export const repairNumberInput = wantedNumber(asRepair);
