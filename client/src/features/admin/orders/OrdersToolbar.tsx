import { SearchIcon } from "@/components/ui/icons";
import OrdersSortChoice from "./OrdersSortChoice";
import OrdersTabs, { type OrdersTab } from "./OrdersTabs";
import type { OrdersSort } from "./ordersView";

// La barre d'outils au-dessus des listes de commandes (20/11) : les deux onglets en bloc à gauche, puis le tri
// par date (06/12) et la recherche à droite (empilés sur téléphone ; sur un écran moyen la recherche passe à la
// ligne). Une seule carte pour les deux pages, Livraisons et Réservations.
export default function OrdersToolbar({
  tab,
  onTab,
  newCount,
  ongoingCount,
  q,
  onQ,
  sort,
  onSort,
  searchLabel,
}: {
  tab: OrdersTab;
  onTab: (tab: OrdersTab) => void;
  newCount: number | undefined;
  ongoingCount: number | undefined;
  q: string;
  onQ: (value: string) => void;
  sort: OrdersSort;
  onSort: (sort: OrdersSort) => void;
  searchLabel: string;
}) {
  return (
    <div className="card flex flex-col gap-3 p-3 sm:flex-row sm:flex-wrap sm:items-center">
      <OrdersTabs tab={tab} onChange={onTab} newCount={newCount} ongoingCount={ongoingCount} />
      <OrdersSortChoice sort={sort} onChange={onSort} />
      <label className="admin-search w-full sm:ml-auto sm:w-auto sm:min-w-48 sm:max-w-xs sm:flex-1">
        <span className="sr-only">{searchLabel}</span>
        <SearchIcon size={18} />
        <input className="input" type="search" placeholder="Numéro, téléphone ou nom…" value={q} onChange={(event) => onQ(event.target.value)} />
      </label>
    </div>
  );
}
