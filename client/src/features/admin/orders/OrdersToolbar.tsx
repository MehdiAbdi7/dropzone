import { PageTools } from "@/features/admin/PageSlots";
import SearchField from "@/features/admin/ui/SearchField";
import OrdersSortChoice from "./OrdersSortChoice";
import type { OrdersSort } from "./ordersView";

// Ce qu'on cherche dans les commandes et dans quel ordre, à côté des onglets. La même barre pour Livraisons et Réservations.
export type OrdersFilter = { q: string; sort: OrdersSort };
export const NO_FILTER: OrdersFilter = { q: "", sort: "newest" };

export default function OrdersToolbar({ filter, onChange, searchLabel }: { filter: OrdersFilter; onChange: (filter: OrdersFilter) => void; searchLabel: string }) {
  return (
    <PageTools>
      <SearchField label={searchLabel} placeholder="Numéro, téléphone ou nom…" value={filter.q} onChange={(q) => onChange({ ...filter, q })} />
      <OrdersSortChoice sort={filter.sort} onChange={(sort) => onChange({ ...filter, sort })} />
    </PageTools>
  );
}
