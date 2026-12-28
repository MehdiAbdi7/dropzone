import type { Variant } from "@/types/api";

// Des occasions identiques qui ne diffèrent que par leur pays (28/12, demande de Mehdi : une seule fiche, et l'origine en
// puces comme le stockage). L'API en donne une par pays, chacune avec sa référence et son stock ; on les réunit ici.
// Tout le reste doit être pareil : un autre prix, une autre batterie ou une autre pièce, ce sont deux appareils.
// Ce qui est à `undefined` ne s'écrit pas en JSON : la référence, le stock et le pays ne comptent donc pas.
const sheet = (variant: Variant) => JSON.stringify({ ...variant, reference: undefined, unitReference: undefined, stock: undefined, origin: undefined });

export function groupByOrigin(variants: Variant[]): Variant[][] {
  const groups: Variant[][] = [];
  for (const variant of variants) {
    const home = variant.origin
      ? groups.find((group) => group.every((one) => one.origin && one.origin !== variant.origin) && sheet(group[0]) === sheet(variant))
      : undefined;
    if (home) home.push(variant);
    else groups.push([variant]);
  }
  return groups;
}
