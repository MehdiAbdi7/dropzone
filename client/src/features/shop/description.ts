import type { JourneyCondition } from "./journey";

// La phrase que le remplissage du catalogue ajoute à la fin des descriptions (server/src/scripts/lib/fillNew.ts).
const NEW_OFFER = / ?Disponible en neuf scellé, garantie \d+ mois\./;

// La description d'un modèle, pour l'état affiché. Sur une occasion, elle annonçait le neuf et sa garantie de 12 mois, alors que
// l'appareil a la sienne (23/12) : cette phrase n'est montrée qu'au neuf.
export function descriptionFor(description: string, condition?: JourneyCondition): string {
  return condition === "refurbished" ? description.replace(NEW_OFFER, "") : description;
}

// Les phrases que le remplissage du catalogue écrit à partir de la fiche technique : elles sont déjà dans le tableau et les cases.
const FROM_SPECS = /^(Écran|Processeur|Carte graphique|Système|Usage|Disponible)\b/;

// La présentation d'un appareil : sa description sans ces phrases. Ce que le magasin écrit lui-même reste.
export function presentation(description: string): string {
  const kept = description.split(/(?<=\.)\s+/).filter((sentence) => !FROM_SPECS.test(sentence));
  return kept.length > 0 ? kept.join(" ") : description;
}

// Les quatre caractéristiques mises en avant, dans cet ordre ; celles que le modèle n'a pas sont sautées.
const HIGHLIGHTS = ["Écran", "Puce", "Processeur", "Appareil photo", "Batterie", "Carte graphique", "Mémoire graphique", "Système"];

export function highlights(rows: [string, string][]): [string, string][] {
  const byLabel = new Map(rows);
  return HIGHLIGHTS.flatMap((label): [string, string][] => {
    const value = byLabel.get(label);
    if (!value) return [];
    return [[label === "Mémoire graphique" ? "Mémoire vidéo (VRAM)" : label, value]];
  }).slice(0, 4);
}
