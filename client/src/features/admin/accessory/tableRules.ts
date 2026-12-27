import { emptyVariant, type VariantDraft } from "../products/productDraft";
import { versionLabel } from "./accessoryRules";

// Le tableau des versions (27/12) : une ligne par téléphone, puissance, longueur ou taille, une colonne par couleur.
// Le prix se règle par ligne, le nombre par case. Aucune fonction ne modifie la liste reçue.
export const COLOR_AXIS = "Couleur";

export type TableRow = { key: string; label: string; variants: VariantDraft[] };
export type RowPatch = Partial<Pick<VariantDraft, "price" | "purchasePrice">>;
export type TableFill = RowPatch & { stock?: string };

// Ce qui fait la ligne d'une version : tous ses choix sauf la couleur.
export function rowKey(variant: VariantDraft): string {
  return JSON.stringify(
    Object.entries(variant.options)
      .filter(([name]) => name !== COLOR_AXIS)
      .sort(([a], [b]) => a.localeCompare(b)),
  );
}

export function tableRows(variants: VariantDraft[]): TableRow[] {
  const rows = new Map<string, VariantDraft[]>();
  for (const variant of variants) rows.set(rowKey(variant), [...(rows.get(rowKey(variant)) ?? []), variant]);
  return [...rows].map(([key, list]) => {
    const options = Object.fromEntries(Object.entries(list[0]!.options).filter(([name]) => name !== COLOR_AXIS));
    return { key, label: versionLabel(options), variants: list };
  });
}

export const cellOf = (row: TableRow, color: string) => row.variants.find((variant) => (variant.options[COLOR_AXIS] ?? "") === color);

// La valeur commune d'une ligne : vide quand ses versions diffèrent.
export function shared(row: TableRow, field: keyof RowPatch): string {
  const values = new Set(row.variants.map((variant) => variant[field]));
  return values.size === 1 ? row.variants[0]![field] : "";
}

export function setRow(variants: VariantDraft[], key: string, patch: RowPatch): VariantDraft[] {
  return variants.map((variant) => (rowKey(variant) === key ? { ...variant, ...patch } : variant));
}

// Le nombre d'une case. Une combinaison qui n'existait pas naît avec les prix, la garantie et les téléphones de sa ligne.
export function setStock(variants: VariantDraft[], key: string, color: string, stock: string): VariantDraft[] {
  const matches = (variant: VariantDraft) => rowKey(variant) === key && (variant.options[COLOR_AXIS] ?? "") === color;
  if (variants.some(matches)) return variants.map((variant) => (matches(variant) ? { ...variant, stock } : variant));
  const model = variants.find((variant) => rowKey(variant) === key);
  if (!model) return variants;
  const created: VariantDraft = {
    ...emptyVariant("new", "accessory"),
    options: { ...model.options, [COLOR_AXIS]: color },
    price: model.price,
    purchasePrice: model.purchasePrice,
    warrantyMonths: model.warrantyMonths,
    compatibleModelIds: [...model.compatibleModelIds],
    stock,
  };
  const last = variants.findLastIndex((variant) => rowKey(variant) === key);
  return [...variants.slice(0, last + 1), created, ...variants.slice(last + 1)];
}

// Remplir d'un coup les lignes montrées : seul ce qui est tapé remplace.
export function fillRows(variants: VariantDraft[], keys: string[], fill: TableFill): VariantDraft[] {
  const patch = Object.fromEntries(Object.entries(fill).filter(([, value]) => value));
  return variants.map((variant) => (keys.includes(rowKey(variant)) ? { ...variant, ...patch } : variant));
}
