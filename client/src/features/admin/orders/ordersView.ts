import type { OrdersTab } from "./OrdersTabs";

// Le sens du tri par date (06/12). Les mêmes mots que l'API (`?sort=`, order.schema.ts).
export type OrdersSort = "newest" | "oldest";

export const SORT_CHOICES: { value: OrdersSort; label: string }[] = [
  { value: "newest", label: "récentes" },
  { value: "oldest", label: "anciennes" },
];

// Ce qu'une liste de commandes montre : un seul objet, pour qu'aucun réglage n'oublie la page.
export type OrdersView = { tab: OrdersTab; q: string; sort: OrdersSort; page: number };

export const FIRST_VIEW: OrdersView = { tab: "new", q: "", sort: "newest", page: 1 };

// Tout changement (onglet, recherche, tri) revient à la page 1, sauf quand c'est la page qu'on change :
// l'ordre des trois lignes ci-dessous suffit, `change` passe en dernier et l'emporte.
export function changeView(view: OrdersView, change: Partial<OrdersView>): OrdersView {
  return { ...view, page: 1, ...change };
}
