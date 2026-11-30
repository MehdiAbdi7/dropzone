import { warrantyLabel } from "@/config/warranty";
import type { Variant } from "@/types/api";

// Les mots de la radiographie d'une affaire. Une réponse de l'API mise en cache avant
// une mise à jour (jusqu'à une minute après la mise en ligne) n'a pas encore tous ces
// champs : on ne dit alors rien, plutôt que de planter ou d'annoncer quelque chose à tort.

export function partOrigin(variant: Pick<Variant, "compatibleParts">, part: string): "compatible" | "d'origine" | null {
  if (!variant.compatibleParts) {
    return null;
  }
  return variant.compatibleParts.includes(part) ? "compatible" : "d'origine";
}

// true : avec sa boîte ; false : sans ; null : l'annonce importée n'en parlait pas (le
// gérant la corrige dans le back-office) ; undefined : réponse en cache sans ce champ.
export function boxLabel(withBox: boolean | null | undefined): string | null {
  if (withBox === true) {
    return "Avec sa boîte d'origine";
  }
  if (withBox === false) {
    return "Sans boîte";
  }
  return withBox === null ? "Boîte non précisée" : null;
}

// Les lignes d'information d'un appareil, dans cet ordre : la garantie, l'origine (une
// information ; un choix seulement entre deux neufs identiques, voir stock.ts) et la référence
// du magasin, à donner au téléphone.
export function dealFacts(variant: Partial<Pick<Variant, "warrantyMonths" | "origin" | "reference">>): string[] {
  const warranty = warrantyLabel(variant.warrantyMonths);
  return [
    ...(warranty ? [warranty] : []),
    ...(variant.origin ? [`Origine : ${variant.origin}`] : []),
    ...(variant.reference ? [`Réf. ${variant.reference}`] : []),
  ];
}

// Le mot qui accompagne la note d'état d'une occasion (29/11, piste A de la refonte de la carte) : « 9/10 » seul ne dit pas si c'est
// bon. Barème choisi par défaut (à régler avec Mehdi) : 10 comme neuf, 9 très bon, 8 bon, 7 correct, moins : moyen.
// Sans note (une annonce importée n'en donne pas : souvent un PC), aucun mot : on n'invente rien.
export function gradeLabel(grade: number | null | undefined): string | null {
  if (typeof grade !== "number") {
    return null;
  }
  if (grade >= 10) {
    return "Comme neuf";
  }
  if (grade >= 9) {
    return "Très bon état";
  }
  if (grade >= 8) {
    return "Bon état";
  }
  return grade >= 7 ? "État correct" : "État moyen";
}
