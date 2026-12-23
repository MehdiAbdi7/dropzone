import type { JourneyCondition } from "./journey";

// La phrase que le remplissage du catalogue ajoute à la fin des descriptions (server/src/scripts/lib/fillNew.ts).
const NEW_OFFER = / ?Disponible en neuf scellé, garantie \d+ mois\./;

// La description d'un modèle, pour l'état affiché. Sur une occasion, elle annonçait le neuf et sa garantie de 12 mois, alors que
// l'appareil a la sienne (23/12) : cette phrase n'est montrée qu'au neuf.
export function descriptionFor(description: string, condition?: JourneyCondition): string {
  return condition === "refurbished" ? description.replace(NEW_OFFER, "") : description;
}
