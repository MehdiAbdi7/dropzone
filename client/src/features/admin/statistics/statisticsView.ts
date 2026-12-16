// Les calculs de la page Statistiques (16/12), sans React : le classement des meilleures ventes et les graphiques.
import type { HistoryOrder } from "@/features/admin/api/historyApi";
import type { StatLine } from "@/features/admin/api/statisticsApi";

type Range = { from: string; to: string };

export type StatLevel = "category" | "brand" | "series" | "model" | "variant";

export const LEVELS: { key: StatLevel; label: string }[] = [
  { key: "variant", label: "Variante" },
  { key: "model", label: "Modèle" },
  { key: "series", label: "Série" },
  { key: "brand", label: "Marque" },
  { key: "category", label: "Catégorie" },
];

export type StatSort = "units" | "revenue" | "profit";

export const NO_CATEGORY = "Hors catalogue";

export type StatRow = {
  key: string;
  label: string;
  // La catégorie (et la marque sous les niveaux fins) : « Samsung » en téléphones n'est pas « Samsung » en tablettes.
  detail: string;
  units: number;
  revenue: number;
  profit: number;
  unknownCostUnits: number;
  orderIds: number[];
};

const variantLabel = (line: StatLine) =>
  [line.name, ...Object.values(line.options ?? {}), line.condition === "new" ? "Neuf" : "Occasion"].filter(Boolean).join(" · ");

// Le classement à plat : on regroupe au niveau choisi, puis on trie. À égalité, l'autre chiffre départage.
export function rankLines(lines: StatLine[], level: StatLevel, sort: StatSort = "units"): StatRow[] {
  const groups = new Map<string, StatRow>();
  for (const line of lines) {
    const category = line.category ?? NO_CATEGORY;
    const label = level === "category" ? category : level === "variant" ? variantLabel(line) : (line[level] ?? line.name);
    const parents = level === "category" ? [] : level === "brand" ? [category] : [category, line.brand];
    const detail = parents.filter(Boolean).join(" · ");
    const key = `${detail}|${label}`;
    const group = groups.get(key) ?? { key, label, detail, units: 0, revenue: 0, profit: 0, unknownCostUnits: 0, orderIds: [] };
    group.units += line.units;
    group.revenue += line.revenue;
    group.profit += line.profit;
    group.unknownCostUnits += line.unknownCostUnits;
    group.orderIds = [...new Set([...group.orderIds, ...line.orderIds])];
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b[sort] - a[sort] || b.units - a.units || b.revenue - a.revenue || a.label.localeCompare(b.label, "fr"));
}

// Les ventes de la période parmi les commandes de l'Historique (qui contient aussi celles créées ou encaissées dedans).
const UNSOLD = ["cancelled", "expired", "returned"];
export function soldBetween(orders: HistoryOrder[], from: string, to: string): HistoryOrder[] {
  return orders.filter((order) => order.saleDate !== null && order.saleDate >= from && order.saleDate <= to && !UNSOLD.includes(order.status));
}

const DAY_MS = 24 * 60 * 60 * 1000;
const asDate = (day: string) => new Date(`${day}T00:00:00Z`);
const asDay = (time: number) => new Date(time).toISOString().slice(0, 10);

export type Sale = { date: string; amount: number };
export type TrendPoint = { key: string; label: string; full: string; amount: number; count: number; collected: number };

const format = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("fr-FR", { ...options, timeZone: "UTC" }).format(asDate(day));

// Un point par jour, ou par mois au-delà de deux mois ; les jours sans vente y sont, à zéro.
export function trend(sales: Sale[], { from, to }: Range, days: { date: string; collected: number }[] = []): TrendPoint[] {
  const monthly = (asDate(to).getTime() - asDate(from).getTime()) / DAY_MS > 62;
  const points = new Map<string, TrendPoint>();
  for (let time = asDate(from).getTime(); time <= asDate(to).getTime(); time += DAY_MS) {
    const day = asDay(time);
    const key = monthly ? day.slice(0, 7) : day;
    if (points.has(key)) continue;
    const label = monthly ? format(day, { month: "short" }) : String(Number(day.slice(8)));
    const full = monthly ? format(day, { month: "long", year: "numeric" }) : format(day, { weekday: "long", day: "numeric", month: "long" });
    points.set(key, { key, label, full, amount: 0, count: 0, collected: 0 });
  }
  for (const sale of sales) {
    const point = points.get(monthly ? sale.date.slice(0, 7) : sale.date);
    if (!point) continue;
    point.amount += sale.amount;
    point.count += 1;
  }
  // L'argent encaissé compte le jour où il est arrivé, réparations comprises.
  for (const day of days) {
    const point = points.get(monthly ? day.date.slice(0, 7) : day.date);
    if (point) point.collected += day.collected;
  }
  return [...points.values()];
}

// L'heure d'Alger (UTC+1 toute l'année) d'un instant : 14 pour « 13:20:00Z ».
export const algiersHour = (instant: string): number => new Date(Date.parse(instant) + 60 * 60 * 1000).getUTCHours();

// Une journée heure par heure (16/12) : de 9h à 21h au moins, élargi aux heures où il y a eu des ventes. Une vente compte à
// l'heure de son premier encaissement.
export function hourly(sales: { saleAt?: string | null; total: number }[]): TrendPoint[] {
  const hours = sales.flatMap((sale) => (sale.saleAt ? [{ hour: algiersHour(sale.saleAt), amount: sale.total }] : []));
  const first = Math.min(9, ...hours.map((sale) => sale.hour));
  const last = Math.max(20, ...hours.map((sale) => sale.hour));
  return Array.from({ length: last - first + 1 }, (_, index) => {
    const hour = first + index;
    const inHour = hours.filter((sale) => sale.hour === hour);
    return {
      key: String(hour),
      label: `${hour}h`,
      full: `De ${hour}h à ${hour + 1}h`,
      amount: inHour.reduce((sum, sale) => sum + sale.amount, 0),
      count: inHour.length,
      collected: 0,
    };
  });
}

// Le moment où on a le plus vendu (en montant), pour la phrase sous le graphique. null sans aucune vente.
export function bestPoint(points: TrendPoint[]): TrendPoint | null {
  return points.reduce<TrendPoint | null>((best, point) => (point.amount > (best?.amount ?? 0) ? point : best), null);
}
