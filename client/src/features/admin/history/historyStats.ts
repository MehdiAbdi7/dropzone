import type { HistoryOrder } from "@/features/admin/api/historyApi";
import type { OrdersSort } from "@/features/admin/orders/ordersView";
import type { PeriodKind } from "@/lib/period";
import type { OrderStatus, PaymentMethod } from "@/types/api";

// Les calculs de l'Historique « version patron » (06/12), sans écran : l'écart avec la période d'avant, le panier moyen,
// les points du graphique, les filtres et la pagination de la liste. Tout est testé dans historyStats.test.ts.

// L'écart en pour cent avec la période d'avant (« ▲ 12 % »). null quand il n'y avait rien avant : un écart sur zéro
// n'a pas de sens (on afficherait « +∞ % »). `Math.abs` : si la période d'avant était en perte (−100), passer à +50 est
// une hausse, pas une baisse.
export function evolution(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / Math.abs(previous)) * 100);
}

// Le panier moyen : ce que rapporte une vente en moyenne.
export const averageBasket = (revenue: number, salesCount: number): number => (salesCount === 0 ? 0 : Math.round(revenue / salesCount));

export type ChartPoint = { key: string; label: string; value: number };

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

// Les barres du graphique de l'argent encaissé. Le serveur n'envoie que les jours où il s'est passé quelque chose : on
// remplit les trous pour que chaque jour du mois ait sa barre (un jour sans rien = une barre à 0). Sur une année, 365
// barres seraient illisibles : on additionne par mois. Sur un seul jour, pas de graphique (une barre ne dit rien).
export function chartPoints(kind: PeriodKind, from: string, to: string, days: { date: string; collected: number }[]): ChartPoint[] {
  if (kind === "day") return [];
  const total = (prefix: string) => days.filter((day) => day.date.startsWith(prefix)).reduce((sum, day) => sum + day.collected, 0);
  if (kind === "year") {
    const year = from.slice(0, 4);
    return MONTHS.map((label, index) => {
      const key = `${year}-${String(index + 1).padStart(2, "0")}`;
      return { key, label, value: total(key) };
    });
  }
  const month = from.slice(0, 7);
  const last = Number(to.slice(8, 10));
  return Array.from({ length: last }, (_, index) => {
    const key = `${month}-${String(index + 1).padStart(2, "0")}`;
    return { key, label: String(index + 1), value: total(key) };
  });
}

// « Tous » dans les listes déroulantes de filtre.
export const ALL = "all";
export type OrderFilters = { status: OrderStatus | typeof ALL; method: PaymentMethod | typeof ALL; sort: OrdersSort };

// Les commandes de la liste après les filtres. Le serveur les envoie déjà les plus récentes d'abord : « plus anciennes
// d'abord » est donc la liste à l'envers. `[...list]` copie avant `reverse()`, qui modifierait la liste reçue (celle du
// cache de RTK Query, partagée avec le reste de la page).
export function filterOrders(orders: HistoryOrder[], filters: OrderFilters): HistoryOrder[] {
  const kept = orders.filter(
    (order) => (filters.status === ALL || order.status === filters.status) && (filters.method === ALL || order.methods.includes(filters.method)),
  );
  return filters.sort === "oldest" ? [...kept].reverse() : kept;
}

export const PAGE_SIZE = 20;

// Une page de la liste. Une page qui n'existe plus (on vient de filtrer, il reste moins de lignes) retombe sur la dernière.
// `count` : le nombre de lignes en tout, pour « 45 commandes ».
export function pageOf<T>(list: T[], page: number, size = PAGE_SIZE): { rows: T[]; page: number; pages: number; count: number } {
  const pages = Math.max(1, Math.ceil(list.length / size));
  const current = Math.min(Math.max(page, 1), pages);
  return { rows: list.slice((current - 1) * size, current * size), page: current, pages, count: list.length };
}
