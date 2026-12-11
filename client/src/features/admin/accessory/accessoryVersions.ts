import { emptyVariant, type VariantDraft } from "../products/productDraft";

// Les versions d'un accessoire sont les combinaisons de ses choix (Modèle × Couleur…). Ces fonctions ne modifient jamais
// la liste reçue : elles en rendent une nouvelle, et une version déjà enregistrée garde son identifiant.

// L'option qui décide des téléphones d'une version (un verre) : ils ne se copient pas d'une taille à l'autre.
export const SCREEN_AXIS = "Taille de l'écran";

export type Bulk = Partial<Pick<VariantDraft, "price" | "stock" | "purchasePrice" | "warrantyMonths">>;

// La variante vide du départ : rien n'y a été choisi ni tapé, elle peut disparaître.
export function isBlank(v: VariantDraft): boolean {
  return v.id === undefined && Object.keys(v.options).length === 0 && !v.reference && !v.price && !v.stock;
}

// Les valeurs d'un choix présentes sur les versions, dans l'ordre d'apparition.
export function valuesOf(variants: VariantDraft[], key: string): string[] {
  return [...new Set(variants.map((v) => v.options[key]).filter(Boolean))];
}

export function axesOf(variants: VariantDraft[]): string[] {
  return [...new Set(variants.flatMap((v) => Object.keys(v.options)))];
}

const withOption = (v: VariantDraft, key: string, value: string): VariantDraft => ({
  ...v,
  options: { ...v.options, [key]: value },
});

const without = (v: VariantDraft, key: string): VariantDraft => ({
  ...v,
  options: Object.fromEntries(Object.entries(v.options).filter(([name]) => name !== key)),
});

// Deux versions qui ne diffèrent que par `key` ont la même signature.
const signature = (v: VariantDraft, key: string) => JSON.stringify(Object.entries(without(v, key).options).sort());

// Une version neuve, avec les prix et la garantie de son modèle, mais ni référence, ni identifiant, ni stock : recopier
// le stock d'une voisine mettrait en vente des articles que le magasin n'a pas. Il se tape (ou « pour toutes »).
function derive(model: VariantDraft, key: string, value: string): VariantDraft {
  return withOption(
    {
      ...emptyVariant("new", "accessory"),
      options: model.options,
      price: model.price,
      purchasePrice: model.purchasePrice,
      warrantyMonths: model.warrantyMonths,
      compatibleModelIds: key === SCREEN_AXIS ? [] : [...model.compatibleModelIds],
    },
    key,
    value,
  );
}

// Ajouter une valeur n'ajoute que les combinaisons qui la concernent : une version retirée à la main le reste.
export function addValue(variants: VariantDraft[], key: string, value: string): VariantDraft[] {
  if (variants.some((v) => v.options[key] === value)) return variants;
  const kept = variants.filter((v) => !isBlank(v));
  if (kept.length === 0) return [withOption(emptyVariant("new", "accessory"), key, value)];
  // Un nouveau choix : les versions existantes le prennent, aucune n'est créée.
  if (kept.every((v) => !v.options[key])) return kept.map((v) => withOption(v, key, value));
  const models = new Map<string, VariantDraft>();
  for (const v of kept) {
    if (!models.has(signature(v, key))) models.set(signature(v, key), v);
  }
  return [...kept, ...[...models.values()].map((model) => derive(model, key, value))];
}

// Retirer une valeur retire ses versions ; la dernière valeur d'un choix ne retire que le choix.
export function removeValue(
  variants: VariantDraft[],
  key: string,
  value: string,
): { variants: VariantDraft[]; savedRemoved: number } {
  if (valuesOf(variants, key).every((present) => present === value)) {
    return { variants: variants.map((v) => without(v, key)), savedRemoved: 0 };
  }
  const left = variants.filter((v) => v.options[key] !== value);
  const savedRemoved = variants.filter((v) => v.options[key] === value && v.id !== undefined).length;
  return { variants: left.length ? left : [emptyVariant("new", "accessory")], savedRemoved };
}

function write(variants: VariantDraft[], patch: Bulk, accepts: (current: string) => boolean): VariantDraft[] {
  const entries = Object.entries(patch).filter(([, value]) => value);
  return variants.map((v) => ({
    ...v,
    ...Object.fromEntries(entries.filter(([field]) => accepts(v[field as keyof Bulk] ?? ""))),
  }));
}

// « Prix et stock pour toutes » : seuls les champs vides sont remplis.
export function fillEmpty(variants: VariantDraft[], patch: Bulk): VariantDraft[] {
  return write(variants, patch, (current) => current === "");
}

// « Appliquer à toutes » : les valeurs tapées remplacent celles des versions.
export function applyAll(variants: VariantDraft[], patch: Bulk): VariantDraft[] {
  return write(variants, patch, () => true);
}

// Un verre : les versions d'une taille qui n'ont pas encore de téléphones reçoivent ceux de cette taille.
export function withPhones(variants: VariantDraft[], size: string, modelIds: number[]): VariantDraft[] {
  return variants.map((v) =>
    v.options[SCREEN_AXIS] === size && v.compatibleModelIds.length === 0 ? { ...v, compatibleModelIds: [...modelIds] } : v,
  );
}
