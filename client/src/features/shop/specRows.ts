import { OPTION_ORDER, SPEC_ORDER } from "@/config/catalog";
import { shownReference } from "./dealLabels";
import { orderedEntries } from "@/lib/format";
import type { ProductDetail, Variant } from "@/types/api";
import { fixedOptions } from "./stock";
import { variantUsage } from "./usage";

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

// La ligne « Usage » du modèle, avec la gamme de la configuration montrée.
export const unitSpecs = (specs: SpecRow[], variant: Pick<Variant, "usage">): SpecRow[] =>
  specs.map(([label, value]) => [label, label === "Usage" ? variantUsage(value, variant.usage) : value]);

// Les lignes propres à un appareil : ses options (hors couleur, qui a sa ligne à part avec sa pastille), la boîte, la garantie,
// l'origine et la référence du magasin. Ce qui manque n'a pas de ligne.
// Des « détails » qui ne disent qu'un nombre de cycles (« 62 cycles », les PC et tablettes importés) : c'est une
// caractéristique, pas une phrase à afficher en tête de fiche.
export function chargeCycles(details: string | null): string | null {
  return details?.match(/^\s*(\d+)\s*cycles?\s*$/i)?.[1] ?? null;
}

export function unitRows(variant: Variant): SpecRow[] {
  const others = Object.fromEntries(Object.entries(variant.options).filter(([label]) => label !== "Couleur"));
  const rows: SpecRow[] = orderedEntries(others, OPTION_ORDER);
  // Une boîte non précisée (null) n'a pas de ligne : on ne dit pas ce qu'on ne sait pas.
  if (variant.withBox === true || variant.withBox === false) {
    rows.push(["Boîte", variant.withBox ? "Avec sa boîte d'origine" : "Sans boîte"]);
  }
  const cycles = chargeCycles(variant.details);
  if (cycles !== null) {
    rows.push(["Cycle de charge", cycles]);
  }
  if (typeof variant.warrantyMonths === "number") {
    rows.push(["Garantie", `${variant.warrantyMonths} mois`]);
  }
  if (variant.origin) {
    rows.push(["Origine", variant.origin]);
  }
  const reference = shownReference(variant);
  if (reference) {
    rows.push(["Référence", reference]);
  }
  return rows;
}

// Le tableau d'une carte en trois blocs (18/12, remarque de Mehdi : « des caractéristiques qui ont un truc en commun, toujours côte
// à côte, une organisation pro ») : ce qu'est l'appareil (couleur, stockage, RAM, SIM, boîte), son état et ses papiers (batterie,
// garantie, référence), puis la fiche technique du modèle (écran, puce, appareil photo…). Dans chaque bloc, une ligne par
// caractéristique (libellé, valeur) : jamais deux par deux puis d'un coup une seule. Les deux premiers blocs se mettent côte à côte
// quand il y a la place (CSS, `spec-groups`).
export type SpecGroup<Row extends [string, unknown]> = { title: string; rows: Row[] };

const DEVICE_LABELS = new Set([...OPTION_ORDER, "Boîte"]);
const CONDITION_LABELS = new Set(["Cycle de charge", "Garantie", "Origine", "Référence"]);

const CARD = "Carte graphique";
const VIDEO_MEMORY = "Mémoire vidéo (VRAM)";

// La mémoire vidéo d'un PC (« Mémoire graphique » au Catalogue) se lit juste après sa carte graphique, sur tous les tableaux (24/12,
// demande de Mehdi). Sans ligne de carte, elle reste à sa place.
export function besideCard<Row extends [string, unknown]>(rows: Row[]): Row[] {
  const memory = rows.find(([label]) => label === "Mémoire graphique");
  if (!memory) return rows;
  const named = [VIDEO_MEMORY, memory[1]] as Row;
  if (!rows.some(([label]) => label === CARD)) return rows.map((row) => (row === memory ? named : row));
  return rows.filter((row) => row !== memory).flatMap((row) => (row[0] === CARD ? [row, named] : [row]));
}

export function groupRows<Row extends [string, unknown]>(all: Row[]): SpecGroup<Row>[] {
  const rows = besideCard(all);
  const hasCard = rows.some(([label]) => label === CARD);
  // La mémoire vidéo est dans le même bloc que sa carte.
  const ofDevice = (label: string) => DEVICE_LABELS.has(label) || (hasCard && label === VIDEO_MEMORY);
  const pick = (test: (label: string) => boolean) => rows.filter(([label]) => test(label));
  const device = pick(ofDevice);
  const papers = pick((label) => CONDITION_LABELS.has(label));
  const technical = pick((label) => !ofDevice(label) && !CONDITION_LABELS.has(label));
  return [
    { title: "L'appareil", rows: device },
    { title: "État et garantie", rows: papers },
    { title: "Fiche technique", rows: technical },
  ].filter((group) => group.rows.length > 0);
}

// Les caractéristiques du modèle sans celles que l'appareil dit déjà (son stockage, sa RAM) : une ligne, une seule fois.
export function withoutRows(specs: SpecRow[], rows: SpecRow[]): SpecRow[] {
  const taken = new Set(rows.map(([label]) => label));
  return specs.filter(([label]) => !taken.has(label));
}
