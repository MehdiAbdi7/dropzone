import type { DeviceModel } from "../api/catalogApi";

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
