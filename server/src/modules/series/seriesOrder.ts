// L'ordre des séries d'une marque, sans base de données : partagé par la boutique et le back-office.

export type OrderedSeries = { name: string; years: (number | null)[] };

// La plus récente d'abord. On compare l'année la plus haute de leurs modèles, puis la plus basse : l'iPhone 16e (2025) ne
// fait pas passer la série 16 (2024 et 2025) devant la 17 (2025 seulement). Puis le nom.
export function compareSeries(a: OrderedSeries, b: OrderedSeries): number {
  const known = (years: (number | null)[]) => years.filter((year): year is number => year !== null);
  const [yearsA, yearsB] = [known(a.years), known(b.years)];
  const newest = (years: number[]) => (years.length ? Math.max(...years) : -Infinity);
  const oldest = (years: number[]) => (years.length ? Math.min(...years) : -Infinity);
  return newest(yearsB) - newest(yearsA) || oldest(yearsB) - oldest(yearsA) || a.name.localeCompare(b.name, "fr");
}

// La gamme d'une série : son nom sans son numéro. « Galaxy S26 » et « Galaxy S25 » donnent « galaxy s », « iPhone 17 »
// donne « iphone ». Le X seul est un numéro (iPhone X, XS, XR : le 10), pas celui de « Galaxy XCover ».
export function seriesRange(name: string): string {
  return name
    .toLowerCase()
    .replace(/\bx[rs]?\b|\d+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Les gammes ne se mélangent pas (23/12, demande de Mehdi : le Galaxy A coupait les Galaxy S, l'iPhone SE coupait les
// iPhone). D'abord la gamme principale, celle qui a le plus de séries, puis les autres ; dans chacune, la plus récente
// d'abord. Une marque où chaque série est seule dans sa gamme (les PC portables) garde l'ordre des dates.
export function sortSeries<T>(list: T[], orderOf: (item: T) => OrderedSeries): T[] {
  const byDate = (a: T, b: T) => compareSeries(orderOf(a), orderOf(b));
  const ranges = new Map<string, T[]>();
  for (const item of [...list].sort(byDate)) {
    const range = seriesRange(orderOf(item).name);
    ranges.set(range, [...(ranges.get(range) ?? []), item]);
  }
  return [...ranges.values()].sort((a, b) => b.length - a.length || byDate(a[0], b[0])).flat();
}
