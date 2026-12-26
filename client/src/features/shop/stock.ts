import { OPTION_ORDER_BY_KIND } from "@/config/catalog";
import type { ProductKind, Variant } from "@/types/api";

// Les calculs du choix d'un neuf, sans React : ce qui reste dans chaque option.
// Exemple de Mehdi : 3 Burgundy (2 en 256 Go, 1 en 512 Go), 1 Noir, 1 Argent.

type Selection = Record<string, string>;

// Les clés d'options présentes dans les variantes, dans l'ordre de la sorte de produit ;
// une clé inconnue de cet ordre passe après, par ordre alphabétique. `exclude` : une clé déjà
// choisie avant (la couleur, à l'étape Couleur), que la page ne redemande pas.
export function optionKeys(
  variants: Variant[],
  kind: ProductKind,
  exclude?: string,
): string[] {
  const order = OPTION_ORDER_BY_KIND[kind];
  const rank = (key: string) =>
    order.includes(key) ? order.indexOf(key) : order.length;
  const keys = [
    ...new Set(variants.flatMap((variant) => Object.keys(variant.options))),
  ].filter((key) => key !== exclude);
  return keys.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, "fr"));
}

// Les options qui ne sont pas un choix (29/11, demande de Mehdi : une iPhone d'Europe n'a qu'une SIM + eSIM et une seule RAM, le client
// n'a rien à choisir). Pour un modèle, une option qui a une seule valeur parmi ses neufs en stock (tous les neufs s'il n'y en a
// aucun en stock) est une caractéristique : l'écran la montre dans « Caractéristiques », pas en puce. La couleur reste hors de
// la règle, elle a sa propre étape. Dès que deux valeurs existent (une autre origine, un autre stockage), le choix revient seul.
export function fixedOptions(variants: Variant[]): Record<string, string> {
  const fresh = variants.filter((variant) => variant.condition === "new");
  const inStock = fresh.filter((variant) => variant.stock > 0);
  const considered = inStock.length > 0 ? inStock : fresh;
  const fixed: Record<string, string> = {};
  const keys = new Set(considered.flatMap((variant) => Object.keys(variant.options)));
  for (const key of keys) {
    if (key === "Couleur") {
      continue;
    }
    const values = new Set(considered.map((variant) => variant.options[key]));
    // `undefined` compte comme une valeur : une option absente d'une variante en fait un vrai choix.
    if (values.size === 1 && !values.has(undefined as unknown as string)) {
      fixed[key] = [...values][0];
    }
  }
  return fixed;
}

// Les options proposées en puces : des vrais choix seulement. `shown` : les variantes affichées (une couleur dans la visionneuse),
// `model` : toutes celles du produit. Une option doit avoir au moins deux valeurs renseignées parmi les affichées (26/12 : la SIM et
// la RAM remplies sur une seule couleur devenaient un « choix » à une réponse). La couleur d'un accessoire reste, et dans la
// visionneuse (`colorChosen`) le stockage aussi (23/12, demande de Mehdi).
export function pickerKeys(shown: Variant[], model: Variant[], kind: ProductKind, colorChosen: boolean): string[] {
  const fixed = fixedOptions(model);
  return optionKeys(shown, kind, colorChosen ? "Couleur" : undefined).filter((key) => {
    if (colorChosen && key === "Stockage") return true;
    if (key in fixed) return false;
    return key === "Couleur" || new Set(shown.map((variant) => variant.options[key]).filter(Boolean)).size > 1;
  });
}

// Le même neuf (même couleur, même stockage) peut venir de deux pays : « Europe » et
// « Japon ». L'origine devient alors un choix comme les autres, le dernier. Quand tous les
// neufs ont la même origine (ou aucune), rien ne change : elle reste une simple information.
export const ORIGIN_KEY = "Origine";
const NO_ORIGIN = "Non précisée";

export function withOriginOption(variants: Variant[]): Variant[] {
  const origins = new Set(variants.map((variant) => variant.origin ?? null));
  if (origins.size < 2) {
    return variants;
  }
  return variants.map((variant) => ({
    ...variant,
    options: { ...variant.options, [ORIGIN_KEY]: variant.origin ?? NO_ORIGIN },
  }));
}

// Une variante a-t-elle les valeurs choisies pour les clés données ?
const matches = (variant: Variant, selected: Selection, keys: string[]) =>
  keys.every((key) => variant.options[key] === selected[key]);

// Pour chaque clé, toutes ses valeurs (la liste ne change pas d'un choix à l'autre) et,
// pour chacune, le stock des variantes qui ont aussi les valeurs choisies des clés d'avant :
// le stockage se compte dans la couleur choisie, la RAM dans la couleur et le stockage.
export function optionChoices(
  variants: Variant[],
  keys: string[],
  selected: Selection,
): { key: string; values: { value: string; stock: number }[] }[] {
  return keys.map((key, index) => {
    const before = keys.slice(0, index);
    const values = [
      ...new Set(
        variants.map((variant) => variant.options[key]).filter(Boolean),
      ),
    ];
    return {
      key,
      values: values.map((value) => ({
        value,
        stock: variants
          .filter(
            (variant) =>
              variant.options[key] === value &&
              matches(variant, selected, before),
          )
          .reduce((sum, variant) => sum + variant.stock, 0),
      })),
    };
  });
}

// Le choix de départ : la variante en stock la moins chère, sinon la première.
export function initialSelection(
  variants: Variant[],
  keys: string[],
): Selection {
  const inStock = variants
    .filter((variant) => variant.stock > 0)
    .sort((a, b) => a.price - b.price);
  const start = inStock[0] ?? variants[0];
  return start
    ? Object.fromEntries(keys.map((key) => [key, start.options[key]]))
    : {};
}

// Le choix demandé par l'adresse (« ?Puissance=45%20W&Câble=USB-C », la colonne d'une affiche
// d'accessoire) : la variante qui a toutes ces options, sinon null (le choix de départ reste).
// Une clé ou une valeur inconnue est ignorée ; sans aucune option reconnue, rien n'est choisi.
export function requestedSelection(
  variants: Variant[],
  keys: string[],
  wanted: Record<string, string | undefined>,
): Selection | null {
  const asked = keys.filter((key) => wanted[key] !== undefined);
  if (asked.length === 0) {
    return null;
  }
  const match = variants.find((variant) => asked.every((key) => variant.options[key] === wanted[key]));
  return match ? Object.fromEntries(keys.map((key) => [key, match.options[key]])) : null;
}

// Le client choisit une valeur : les clés suivantes gardent leur valeur si elle est encore
// en stock avec ce choix, sinon passent à la première valeur en stock (sinon la première).
export function selectOption(
  variants: Variant[],
  keys: string[],
  selected: Selection,
  key: string,
  value: string,
): Selection {
  const next: Selection = { ...selected, [key]: value };
  for (const later of keys.slice(keys.indexOf(key) + 1)) {
    const { values } = optionChoices(variants, keys, next)[keys.indexOf(later)];
    const current = values.find((item) => item.value === next[later]);
    if (!current || current.stock === 0) {
      next[later] = (values.find((item) => item.stock > 0) ?? values[0])?.value;
    }
  }
  return next;
}
