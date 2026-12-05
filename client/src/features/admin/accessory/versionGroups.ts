import { OPTION_ORDER_BY_KIND } from "@/config/catalog";
import { formatPrice } from "@/lib/format";
import type { DeviceModel } from "../api/catalogApi";
import type { VariantDraft } from "../products/productDraft";
import { axesOf, valuesOf } from "./accessoryVersions";
import { modelGroups } from "./modelGroups";

// Ce que les fenêtres d'un accessoire montrent (05/12) : les versions en groupes, et un résumé par ligne pour ne rien
// étaler d'avance.

// Les choix dans l'ordre de la boutique.
export function axisRank(axis: string): number {
  const order = OPTION_ORDER_BY_KIND.accessory;
  return order.includes(axis) ? order.indexOf(axis) : order.length;
}

// Le choix qui groupe les versions : le premier qui a plusieurs valeurs, seulement s'il en existe un second.
export function groupAxis(variants: VariantDraft[]): string | null {
  const wide = axesOf(variants)
    .filter((axis) => valuesOf(variants, axis).length > 1)
    .sort((a, b) => axisRank(a) - axisRank(b));
  return wide.length > 1 ? wide[0] : null;
}

export function versionGroups(variants: VariantDraft[], axis: string): { value: string; variants: VariantDraft[] }[] {
  const groups = new Map<string, VariantDraft[]>();
  for (const variant of variants) {
    const value = variant.options[axis] || `Sans ${axis.toLowerCase()}`;
    groups.set(value, [...(groups.get(value) ?? []), variant]);
  }
  return [...groups].map(([value, list]) => ({ value, variants: list }));
}

export function groupSummary(variants: VariantDraft[]): { text: string; todo: boolean } {
  const count = `${variants.length} version${variants.length > 1 ? "s" : ""}`;
  const missing = variants.filter((v) => !v.price.trim() || !v.stock.trim()).length;
  if (missing) return { text: `${count} · ${missing} à compléter`, todo: true };
  const prices = variants.map((v) => Number(v.price));
  const [low, high] = [Math.min(...prices), Math.max(...prices)];
  const price = low === high ? formatPrice(low) : `${formatPrice(low)} à ${formatPrice(high)}`;
  const stock = variants.reduce((sum, v) => sum + Number(v.stock), 0);
  return { text: `${count} · ${price} · stock ${stock}`, todo: false };
}

// Un groupe modifié reprend sa place : `before` est ce qu'il contenait, `after` ce qu'il en reste.
export function mergeSubset(all: VariantDraft[], before: VariantDraft[], after: VariantDraft[]): VariantDraft[] {
  const inGroup = new Set(before.map((v) => v.key));
  const next = new Map(after.map((v) => [v.key, v]));
  return all.flatMap((v) => {
    if (!inGroup.has(v.key)) return [v];
    const changed = next.get(v.key);
    return changed ? [changed] : [];
  });
}

export function axisSummary(values: string[]): string {
  if (values.length === 0) return "Aucune valeur cochée";
  return values.length > 3 ? `${values.length} cochés` : values.join(", ");
}

export type ModelSection = { title: string; names: string[]; checked: number };

// Les séries de la fenêtre des modèles, avec le nombre de cochés. Une valeur absente du catalogue reste décochable.
export function modelSections(models: DeviceModel[], values: string[]): ModelSection[] {
  const section = (title: string, names: string[]): ModelSection => ({
    title,
    names,
    checked: names.filter((name) => values.includes(name)).length,
  });
  const known = new Set(models.map((model) => model.name));
  const lost = values.filter((value) => !known.has(value));
  return [
    ...modelGroups(models).map((group) => section(group.title, group.models.map((model) => model.name))),
    ...(lost.length ? [section("Hors catalogue", lost)] : []),
  ];
}
