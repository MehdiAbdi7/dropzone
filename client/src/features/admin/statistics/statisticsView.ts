// Les calculs de la page Statistiques (16/12), sans React : les périodes et le classement des meilleures ventes.
import type { StatLine } from "@/features/admin/api/statisticsApi";
import { periodRange, shiftPeriod } from "@/lib/period";

export type StatPeriod = "today" | "week" | "month" | "year" | "custom";

export const PERIODS: { key: StatPeriod; label: string }[] = [
  { key: "today", label: "Aujourd'hui" },
  { key: "week", label: "7 jours" },
  { key: "month", label: "Ce mois" },
  { key: "year", label: "Cette année" },
  { key: "custom", label: "Dates" },
];

type Range = { from: string; to: string };

export function statRange(period: StatPeriod, today: string, custom?: Range): Range {
  if (period === "custom" && custom) {
    return custom.from <= custom.to ? custom : { from: custom.to, to: custom.from };
  }
  if (period === "month") return periodRange("month", today);
  if (period === "year") return periodRange("year", today);
  if (period === "week") {
    // En UTC, comme lib/period : le fuseau du téléphone ne doit pas faire glisser le jour.
    const start = new Date(`${today}T00:00:00Z`);
    start.setUTCDate(start.getUTCDate() - 6);
    return { from: start.toISOString().slice(0, 10), to: today };
  }
  return { from: today, to: today };
}

export type StatLevel = "category" | "brand" | "series" | "model";

export const LEVELS: { key: StatLevel; label: string }[] = [
  { key: "category", label: "Catégorie" },
  { key: "brand", label: "Marque" },
  { key: "series", label: "Série" },
  { key: "model", label: "Modèle" },
];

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
  orders: number;
};

export function groupLines(lines: StatLine[], level: StatLevel): StatRow[] {
  const groups = new Map<string, StatRow & { orderIds: Set<number> }>();
  for (const line of lines) {
    const category = line.category ?? NO_CATEGORY;
    const label = level === "category" ? category : (line[level] ?? line.name);
    const parents = level === "category" ? [] : level === "brand" ? [category] : [category, line.brand];
    const detail = parents.filter(Boolean).join(" · ");
    const key = `${detail}|${label}`;
    const group = groups.get(key) ?? {
      key,
      label,
      detail,
      units: 0,
      revenue: 0,
      profit: 0,
      unknownCostUnits: 0,
      orders: 0,
      orderIds: new Set<number>(),
    };
    group.units += line.units;
    group.revenue += line.revenue;
    group.profit += line.profit;
    group.unknownCostUnits += line.unknownCostUnits;
    for (const id of line.orderIds) group.orderIds.add(id);
    group.orders = group.orderIds.size;
    groups.set(key, group);
  }
  return [...groups.values()]
    .map(({ orderIds: _orderIds, ...row }) => row)
    .sort((a, b) => b.units - a.units || b.revenue - a.revenue || a.label.localeCompare(b.label, "fr"));
}

const DAY_MS = 24 * 60 * 60 * 1000;
const asDate = (day: string) => new Date(`${day}T00:00:00Z`);
const asDay = (time: number) => new Date(time).toISOString().slice(0, 10);

// La période d'avant, de même durée : la veille, les 7 jours d'avant, le mois ou l'année d'avant.
export function previousRange(period: StatPeriod, range: Range): Range {
  if (period === "month") return periodRange("month", shiftPeriod("month", range.from, -1));
  if (period === "year") return periodRange("year", shiftPeriod("year", range.from, -1));
  const start = asDate(range.from).getTime();
  const length = asDate(range.to).getTime() - start + DAY_MS;
  return { from: asDay(start - length), to: asDay(start - DAY_MS) };
}

// L'évolution en pourcentage ; null quand il n'y avait rien avant (« +∞ % » ne dirait rien).
export const change = (now: number, before: number): number | null => (before === 0 ? null : Math.round(((now - before) / before) * 100));

export type Sale = { date: string; amount: number };
export type TrendPoint = { key: string; label: string; full: string; amount: number; count: number };

const format = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("fr-FR", { ...options, timeZone: "UTC" }).format(asDate(day));

// Un point par jour, ou par mois au-delà de deux mois ; les jours sans vente y sont, à zéro.
export function trend(sales: Sale[], { from, to }: Range): TrendPoint[] {
  const monthly = (asDate(to).getTime() - asDate(from).getTime()) / DAY_MS > 62;
  const points = new Map<string, TrendPoint>();
  for (let time = asDate(from).getTime(); time <= asDate(to).getTime(); time += DAY_MS) {
    const day = asDay(time);
    const key = monthly ? day.slice(0, 7) : day;
    if (points.has(key)) continue;
    const label = monthly ? format(day, { month: "short" }) : String(Number(day.slice(8)));
    const full = monthly ? format(day, { month: "long", year: "numeric" }) : format(day, { weekday: "long", day: "numeric", month: "long" });
    points.set(key, { key, label, full, amount: 0, count: 0 });
  }
  for (const sale of sales) {
    const point = points.get(monthly ? sale.date.slice(0, 7) : sale.date);
    if (!point) continue;
    point.amount += sale.amount;
    point.count += 1;
  }
  return [...points.values()];
}

// Les jours de la semaine, dans l'ordre d'ici : la semaine commence le samedi.
export const WEEKDAYS = ["Sam", "Dim", "Lun", "Mar", "Mer", "Jeu", "Ven"];

export function byWeekday(sales: Sale[]): { label: string; count: number; amount: number }[] {
  const days = WEEKDAYS.map((label) => ({ label, count: 0, amount: 0 }));
  for (const sale of sales) {
    // getUTCDay : 0 = dimanche ; +1 pour que samedi tombe à 0.
    const day = days[(asDate(sale.date).getUTCDay() + 1) % 7];
    day.count += 1;
    day.amount += sale.amount;
  }
  return days;
}
