// La visionneuse des variantes (05/12, demande de Mehdi), sans React. Sur un PC ou une tablette la couleur compte peu : on
// glisse entre nos variantes en stock, neuves ou d'occasion, et tout suit la variante affichée (la couleur n'en est qu'une
// information). Les smartphones gardent la visionneuse de couleurs (colorViewerRules.ts).
import { formatPrice } from "@/lib/format";
import { DEVICE_KINDS, OPTION_ORDER_BY_KIND } from "@/config/catalog";
import { orderedEntries } from "@/lib/format";
import type { ProductDetail, ProductKind, Variant } from "@/types/api";
import type { ViewerParams } from "./colorViewerRules";
import { kindIcon } from "./colors";
import type { JourneyCondition } from "./journey";

const BY_VARIANT: ProductKind[] = ["laptop", "tablet"];

export function usesVariantViewer(kind: ProductKind | undefined): boolean {
  return kind !== undefined && BY_VARIANT.includes(kind);
}

// Un appareil qui a une visionneuse (page `/couleurs`) : par variantes, ou par couleurs quand son modèle en a. Les autres
// gardent l'affiche Neuf scellé / Occasion.
export function hasViewer(product: ProductDetail): boolean {
  return usesVariantViewer(product.category.kind) || (DEVICE_KINDS.includes(product.category.kind) && product.colors.length > 0);
}

// Où mène le choix Neuf ou Occasion de la page d'un modèle (18/12) : la visionneuse déjà ouverte sur cet état pour un
// appareil qui en a une, sinon la fiche `/neuf` ou `/occasion` (sans passer par une redirection).
export function conditionHref(product: ProductDetail, condition: JourneyCondition): string {
  const step = condition === "new" ? "neuf" : "occasion";
  return hasViewer(product) ? `/produits/${product.slug}/couleurs?etat=${step}` : `/produits/${product.slug}/${step}`;
}

// Les variantes qu'on fait défiler dans un état : en stock, de la moins chère à la plus chère.
export function deckOf(variants: Variant[], condition: JourneyCondition): Variant[] {
  return variants
    .filter((variant) => variant.condition === condition && variant.stock > 0)
    .sort((a, b) => a.price - b.price || a.reference.localeCompare(b.reference));
}

const first = (param: string | string[] | undefined) => (Array.isArray(param) ? param[0] : param);

// Où l'on démarre : la variante de l'adresse (lien d'une story), sinon l'état de l'adresse ou le premier qui a du stock
// (le neuf d'abord), puis la première variante de la couleur demandée. Un lien périmé n'ouvre jamais une page vide.
export function startDeck(variants: Variant[], params: ViewerParams): { condition: JourneyCondition; index: number } {
  const reference = first(params.variante);
  const asked = variants.find((variant) => variant.reference === reference && variant.stock > 0);
  const etat = first(params.etat);
  const condition: JourneyCondition =
    asked?.condition ??
    (etat === "neuf" ? "new" : etat === "occasion" ? "refurbished" : null) ??
    (deckOf(variants, "new").length > 0 || deckOf(variants, "refurbished").length === 0 ? "new" : "refurbished");
  const deck = deckOf(variants, condition);
  const color = first(params.couleur) ?? first(params.preview);
  const found = deck.findIndex((variant) => (asked ? variant.reference === asked.reference : variant.options.Couleur === color));
  return { condition, index: Math.max(found, 0) };
}

export function variantTitle(condition: JourneyCondition, index: number, count: number): string {
  const name = condition === "new" ? "Neuf scellé" : "Occasion";
  return count > 1 ? `${name} ${index + 1} sur ${count}` : name;
}

// La configuration en une ligne (« Core i5 · 16 Go · 512 Go ») ; la couleur a sa ligne à part, avec sa pastille.
export function variantLine(variant: Variant, kind: ProductKind): string {
  const others = Object.fromEntries(Object.entries(variant.options).filter(([label]) => label !== "Couleur"));
  return orderedEntries(others, OPTION_ORDER_BY_KIND[kind])
    .map(([label, value]) => `${label} ${value}`)
    .join(" · ");
}

// Sous « Occasion 1 sur 2 » (14/12) : ce qui change d'un appareil à l'autre, sur une ligne, visible sans descendre.
export function unitLine(variant: Variant): string {
  return withState([variant.options.Stockage], variant);
}

// La même ligne pour un PC ou une tablette (23/12, demande de Mehdi) : la RAM et le stockage toujours, le reste (processeur, carte
// graphique, couleur…) seulement quand une autre variante du choix en a un différent.
export function deckLine(variant: Variant, deck: Variant[], kind: ProductKind): string {
  const kept = orderedEntries(variant.options, OPTION_ORDER_BY_KIND[kind]).filter(
    ([label]) => label === "RAM" || label === "Stockage" || deck.some((other) => other.options[label] !== variant.options[label]),
  );
  return withState(kept.map(([label, value]) => (label === "RAM" ? `RAM ${value}` : value)), variant);
}

// Les options, puis la note, la batterie et le prix. Une valeur absente n'est pas écrite.
function withState(options: (string | undefined)[], variant: Variant): string {
  return [
    ...options,
    typeof variant.grade === "number" ? `${variant.grade}/10` : null,
    typeof variant.batteryHealth === "number" ? `Batterie ${variant.batteryHealth} %` : null,
    formatPrice(variant.price),
  ]
    .filter(Boolean)
    .join(" · ");
}

// La grande photo : la principale du produit, la même d'une variante à l'autre (les photos de l'exemplaire sont dessous).
export function mainPhoto(product: ProductDetail, variant: Variant | undefined): string {
  const color = product.colors.find((one) => one.name === variant?.options.Couleur);
  return product.images[0]?.url ?? color?.photoUrl ?? kindIcon(product.category.kind);
}

// La requête de l'adresse après un changement : l'état et la variante affichée (un lien copié ramène dessus).
export function variantSearch(current: string, condition: JourneyCondition, reference: string | null): string {
  const query = new URLSearchParams(current);
  for (const key of ["apercu", "couleur", "etat", "variante"]) {
    query.delete(key);
  }
  query.set("etat", condition === "new" ? "neuf" : "occasion");
  if (reference) {
    query.set("variante", reference);
  }
  return query.toString();
}
