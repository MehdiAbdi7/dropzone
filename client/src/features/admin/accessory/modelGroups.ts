import type { DeviceModel } from "../api/catalogApi";
import type { VariantDraft } from "../products/productDraft";
import { valuesOf } from "./accessoryVersions";

// Le choix dont les valeurs sont les téléphones du catalogue.
export const MODEL_AXIS = "Modèle";

// Les téléphones et tablettes proposés pour un accessoire, rangés par série pour en cocher une entière.
export function modelGroups(models: DeviceModel[]): { title: string; models: DeviceModel[] }[] {
  const named = new Map<string, DeviceModel[]>();
  const loose = new Map<string, DeviceModel[]>();
  for (const model of models) {
    if (model.kind !== "phone" && model.kind !== "tablet") continue;
    const [groups, title] = model.series ? [named, model.series] : [loose, `${model.brand}, sans série`];
    groups.set(title, [...(groups.get(title) ?? []), model]);
  }
  // « iPhone 16 » avant « iPhone 9 » : les nombres se comparent comme des nombres.
  const sorted = (groups: Map<string, DeviceModel[]>) =>
    [...groups]
      .sort(([a], [b]) => b.localeCompare(a, "fr", { numeric: true }))
      .map(([title, list]) => ({ title, models: list }));
  return [...sorted(named), ...sorted(loose)];
}

// La compatibilité du produit après avoir coché ou décoché un modèle ; une valeur hors catalogue ne la change pas.
export function compatibleAfter(
  compatibleIds: number[],
  models: DeviceModel[],
  modelName: string,
  added: boolean,
): number[] {
  const model = models.find((m) => m.name === modelName);
  if (!model) return compatibleIds;
  const others = compatibleIds.filter((id) => id !== model.id);
  if (!added) return others;
  return compatibleIds.includes(model.id) ? compatibleIds : [...others, model.id];
}

// Des versions retirées : un modèle qui n'en a plus aucune sort de la compatibilité, sinon la boutique proposerait le
// produit sur ce téléphone sans rien à lui vendre.
export function withoutLostModels(
  compatibleIds: number[],
  models: DeviceModel[],
  before: VariantDraft[],
  after: VariantDraft[],
): number[] {
  const left = valuesOf(after, MODEL_AXIS);
  return valuesOf(before, MODEL_AXIS)
    .filter((name) => !left.includes(name))
    .reduce((ids, name) => compatibleAfter(ids, models, name, false), compatibleIds);
}
