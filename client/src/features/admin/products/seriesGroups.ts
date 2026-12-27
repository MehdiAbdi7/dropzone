// Les modèles d'une marque rangés par série (27/12) : la série la plus récente d'abord, ceux sans série à la fin.
const NO_SERIES = "Sans série";
const byName = new Intl.Collator("fr", { numeric: true }).compare;

export function bySeries<Model extends { name: string; series?: string | null; releaseYear: number | null }>(models: Model[]) {
  const groups = new Map<string, Model[]>();
  for (const model of models) {
    const name = model.series ?? NO_SERIES;
    groups.set(name, [...(groups.get(name) ?? []), model]);
  }
  const year = (list: Model[]) => Math.max(0, ...list.map((model) => model.releaseYear ?? 0));
  return [...groups]
    .map(([name, list]) => ({ name, models: [...list].sort((a, b) => byName(a.name, b.name)) }))
    .sort((a, b) => Number(a.name === NO_SERIES) - Number(b.name === NO_SERIES) || year(b.models) - year(a.models) || byName(b.name, a.name));
}
