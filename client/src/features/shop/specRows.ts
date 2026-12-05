import { OPTION_ORDER, SPEC_ORDER } from "@/config/catalog";
import { orderedEntries } from "@/lib/format";
import type { ProductDetail, Variant } from "@/types/api";
import { fixedOptions } from "./stock";

// Les lignes de la fiche fusionnée (29/11, remarque de Mehdi : « fusionner la carte de l'appareil avec celle des caractéristiques »).
// Une seule liste sous le schéma : d'abord ce qui est propre à l'appareil choisi (stockage, SIM, boîte, garantie…), ensuite les
// caractéristiques du modèle (écran, puce…). Plus de nom collé du genre « Titane noir · une SIM · 256 Go » : chaque chose a sa ligne.
// Règle de Mehdi : ce qui n'est pas renseigné n'a pas de ligne (jamais « non précisé » ni « non mesuré »).
export type SpecRow = [label: string, value: string];

// Les caractéristiques du modèle, dans l'ordre voulu. Les options sans choix (une seule RAM sur le modèle…) en font partie ;
// `withFixedOptions` à false pour une occasion, dont les options sont celles de chaque exemplaire (voir ProductFacts).
export function modelSpecs(product: Pick<ProductDetail, "specs" | "variants">, withFixedOptions = true): SpecRow[] {
  const merged = { ...(withFixedOptions ? fixedOptions(product.variants) : {}), ...product.specs };
  return orderedEntries(merged, SPEC_ORDER);
}

// Les lignes propres à un appareil : ses options (hors couleur, qui a sa ligne à part avec sa pastille), la boîte, la garantie,
// l'origine et la référence du magasin. Ce qui manque n'a pas de ligne.
export function unitRows(variant: Variant): SpecRow[] {
  const others = Object.fromEntries(Object.entries(variant.options).filter(([label]) => label !== "Couleur"));
  const rows: SpecRow[] = orderedEntries(others, OPTION_ORDER);
  // Une boîte non précisée (null) n'a pas de ligne : on ne dit pas ce qu'on ne sait pas.
  if (variant.withBox === true || variant.withBox === false) {
    rows.push(["Boîte", variant.withBox ? "Avec sa boîte d'origine" : "Sans boîte"]);
  }
  if (typeof variant.warrantyMonths === "number") {
    rows.push(["Garantie", `${variant.warrantyMonths} mois`]);
  }
  if (variant.origin) {
    rows.push(["Origine", variant.origin]);
  }
  if (variant.reference) {
    rows.push(["Référence", variant.reference]);
  }
  return rows;
}

// Une valeur trop longue pour une demi-largeur de carte. Un morceau d'interface (la pastille de couleur) est court.
export function isLongValue(value: unknown): boolean {
  return typeof value === "string" && value.length > 32;
}

// Les lignes longues à la fin (elles prennent toute la largeur) : les courtes se suivent deux par deux sans trou.
export function longLast<Row extends [string, unknown]>(rows: Row[]): Row[] {
  return [...rows.filter(([, value]) => !isLongValue(value)), ...rows.filter(([, value]) => isLongValue(value))];
}

// Les caractéristiques du modèle sans celles que l'appareil dit déjà (son stockage, sa RAM) : une ligne, une seule fois.
export function withoutRows(specs: SpecRow[], rows: SpecRow[]): SpecRow[] {
  const taken = new Set(rows.map(([label]) => label));
  return specs.filter(([label]) => !taken.has(label));
}
