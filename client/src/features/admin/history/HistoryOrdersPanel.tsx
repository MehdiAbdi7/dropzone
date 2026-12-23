import type { History, HistoryChannelType } from "@/features/admin/api/historyApi";
import OrdersPagination from "@/features/admin/orders/OrdersPagination";
import OrdersSortChoice from "@/features/admin/orders/OrdersSortChoice";
import SearchField from "@/features/admin/ui/SearchField";
import { formatPrice } from "@/lib/format";
import { CHANNEL_LABELS, CHANNEL_ORDER } from "./HistoryChannels";
import HistoryOrders from "./HistoryOrders";
import HistoryRepairs from "./HistoryRepairs";
import { filterOrders, pageOf, type OrderFilters } from "./historyStats";

// Ce que la liste montre : le sens du tri et la page. Vit dans la page (la feuille imprimée suit le même tri).
export type ListView = OrderFilters & { page: number };
export const FIRST_LIST: ListView = { sort: "newest", page: 1 };

const ALL_CHANNELS = "all";

// L'onglet « Ventes » des Statistiques (refait le 16/12) : d'abord le mode de vente (magasin, livraison, réservation,
// échange, réparation), puis la recherche et le sens du tri, puis les ventes terminées par pages de 20. Le mode de vente est
// le même filtre que « Où on a vendu » du résumé : choisir l'un change l'autre. Sous « Réparations » : les réparations
// rendues.
export default function HistoryOrdersPanel({
  data,
  type,
  onType,
  list,
  onList,
  q,
  onQ,
  onOpen,
}: {
  data: History;
  type: HistoryChannelType | undefined;
  onType: (type: HistoryChannelType | undefined) => void;
  list: ListView;
  // Chaque changement revient à la page 1 (voir la page) ; seul le changement de page garde le reste.
  onList: (change: Partial<ListView>) => void;
  q: string;
  onQ: (value: string) => void;
  onOpen: (id: number) => void;
}) {
  const repairs = type === "repair";
  const sales = filterOrders(data, list);
  const ordersPage = pageOf(sales, list.page);
  const repairsPage = pageOf(data.repairs, list.page);
  const { page, pages, count } = repairs ? repairsPage : ordersPage;
  const total = repairs ? data.repairs.reduce((sum, repair) => sum + repair.paidAmount, 0) : sales.reduce((sum, order) => sum + order.total, 0);
  const word = repairs ? "réparation" : "vente";

  return (
    <div className="space-y-3">
      <div className="tools">
        <select
          className="admin-select w-full sm:w-auto"
          aria-label="Mode de vente"
          value={type ?? ALL_CHANNELS}
          onChange={(event) => onType(event.target.value === ALL_CHANNELS ? undefined : (event.target.value as HistoryChannelType))}
        >
          <option value={ALL_CHANNELS}>Toutes les ventes</option>
          {CHANNEL_ORDER.map((channel) => (
            <option key={channel} value={channel}>
              {CHANNEL_LABELS[channel]}
            </option>
          ))}
        </select>
        {repairs ? null : <OrdersSortChoice sort={list.sort} onChange={(sort) => onList({ sort })} />}
        <SearchField label={repairs ? "Chercher une réparation" : "Chercher une vente"} placeholder="Numéro, téléphone ou nom…" value={q} onChange={onQ} />
      </div>

      {!repairs && data.ordersTruncated ? (
        <p role="status" className="tone-note" data-tone="amber">
          Seules les 500 commandes les plus récentes sont listées à l&apos;écran. Les chiffres comptent toute la période, et la
          feuille imprimée contient toutes les ventes.
        </p>
      ) : null}

      <p className="text-ink-muted" role="status">
        <span className="font-bold text-ink">
          {count} {word}
          {count > 1 ? "s" : ""}
        </span>
        {count > 0 ? <> · {formatPrice(total)}</> : null}
      </p>

      {repairs ? <HistoryRepairs repairs={repairsPage.rows} /> : <HistoryOrders orders={ordersPage.rows} onOpen={onOpen} />}
      <OrdersPagination page={page} pages={pages} onChange={(next) => onList({ page: next })} />
    </div>
  );
}
