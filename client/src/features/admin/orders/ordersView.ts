// Le sens du tri par date (06/12). Les mêmes mots que l'API (`?sort=`, order.schema.ts).
export type OrdersSort = "newest" | "oldest";

export const SORT_CHOICES: { value: OrdersSort; label: string }[] = [
  { value: "newest", label: "Récentes" },
  { value: "oldest", label: "Anciennes" },
];
