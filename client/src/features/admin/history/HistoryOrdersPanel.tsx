import { PAYMENT_METHOD_LABELS, STATUS_LABELS } from "@/config/catalog";
import { SearchIcon } from "@/components/ui/icons";
import type { History } from "@/features/admin/api/historyApi";
import OrdersPagination from "@/features/admin/orders/OrdersPagination";
import OrdersSortChoice from "@/features/admin/orders/OrdersSortChoice";
import type { OrderStatus, PaymentMethod } from "@/types/api";
import HistoryOrders from "./HistoryOrders";
import HistoryRepairs from "./HistoryRepairs";
import { ALL, filterOrders, pageOf, type OrderFilters } from "./historyStats";

// Ce que la liste montre : les filtres et la page. Vit dans la page (la feuille imprimée suit les mêmes filtres).
export type ListView = OrderFilters & { page: number };
export const FIRST_LIST: ListView = { status: ALL, method: ALL, sort: "newest", page: 1 };

const STATUSES = Object.keys(STATUS_LABELS) as OrderStatus[];
const METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];

// L'onglet « Commandes » de l'Historique (06/12) : recherche, filtres (statut, moyen de paiement), sens du tri, puis la
// liste par pages de 20. Sous l'onglet Réparations : les réparations rendues, paginées de la même façon.
export default function HistoryOrdersPanel({
  data,
  repairTab,
  list,
  onList,
  q,
  onQ,
  onOpen,
}: {
  data: History;
  repairTab: boolean;
  list: ListView;
  // Chaque changement de filtre revient à la page 1 (voir la page) ; seul le changement de page garde les filtres.
  onList: (change: Partial<ListView>) => void;
  q: string;
  onQ: (value: string) => void;
  onOpen: (id: number) => void;
}) {
  const ordersPage = pageOf(filterOrders(data.orders, list), list.page);
  const repairsPage = pageOf(data.repairs, list.page);
  const { page, pages, count } = repairTab ? repairsPage : ordersPage;

  return (
    <div className="space-y-3">
      <div className="card flex flex-col gap-3 p-3 lg:flex-row lg:flex-wrap lg:items-center">
        <label className="admin-search w-full lg:w-auto lg:min-w-56 lg:flex-1">
          <span className="sr-only">{repairTab ? "Chercher une réparation" : "Chercher une commande"}</span>
          <SearchIcon size={18} />
          <input
            className="input"
            type="search"
            placeholder={repairTab ? "Numéro (061226-01), téléphone ou nom…" : "Numéro, téléphone ou nom…"}
            value={q}
            onChange={(event) => onQ(event.target.value)}
          />
        </label>
        {repairTab ? null : (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex">
              <label className="min-w-0">
                <span className="sr-only">Statut</span>
                <select className="admin-select w-full" value={list.status} onChange={(event) => onList({ status: event.target.value as ListView["status"] })}>
                  <option value={ALL}>Tous les statuts</option>
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {STATUS_LABELS[status]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="min-w-0">
                <span className="sr-only">Moyen de paiement</span>
                <select className="admin-select w-full" value={list.method} onChange={(event) => onList({ method: event.target.value as ListView["method"] })}>
                  <option value={ALL}>Tous les paiements</option>
                  {METHODS.map((method) => (
                    <option key={method} value={method}>
                      {PAYMENT_METHOD_LABELS[method]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <OrdersSortChoice sort={list.sort} onChange={(sort) => onList({ sort })} />
          </>
        )}
      </div>

      {!repairTab && data.ordersTruncated ? (
        <p role="status" className="card border-amber p-3 text-sm">
          Seules les 500 commandes les plus récentes sont listées à l&apos;écran. Les chiffres comptent toute la période, et la
          feuille imprimée contient toutes les commandes.
        </p>
      ) : null}

      <p className="text-sm text-ink-muted" role="status">
        {count} {repairTab ? "réparation" : "commande"}
        {count > 1 ? "s" : ""}
      </p>

      {repairTab ? (
        <HistoryRepairs repairs={repairsPage.rows} />
      ) : (
        <HistoryOrders orders={ordersPage.rows} onOpen={onOpen} />
      )}
      <OrdersPagination page={page} pages={pages} onChange={(next) => onList({ page: next })} />
    </div>
  );
}
