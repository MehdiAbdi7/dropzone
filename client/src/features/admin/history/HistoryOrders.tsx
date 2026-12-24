import { ArrowRightIcon, CashIcon } from "@/components/ui/icons";
import ConditionBadge from "@/features/admin/ui/ConditionBadge";
import { PAYMENT_METHOD_LABELS } from "@/config/catalog";
import { useAdminRole } from "@/features/admin/AdminRoleContext";
import type { HistoryOrder } from "@/features/admin/api/historyApi";
import { Cost } from "@/features/admin/costs/CostGuard";
import EmptyState from "@/features/admin/ui/EmptyState";
import { formatPrice, orderedEntries } from "@/lib/format";
import type { OrderType } from "@/types/api";
import { PROFIT_KEY } from "./historyStats";

// Le bénéfice d'une commande : « — » tant qu'elle n'est pas vendue, « inconnu » quand un prix
// d'achat manque (jamais un faux chiffre).
export function profitText(order: HistoryOrder): string {
  if (order.saleDate === null) return "—";
  return order.profit === null ? "inconnu" : formatPrice(order.profit);
}

// La réduction accordée sur une commande (lot 3) : « −9 000 DA » ; « +5 000 DA » quand un prix dépasse le catalogue.
export const discountText = (discount: number) => (discount === 0 ? "—" : `${discount > 0 ? "−" : "+"}${formatPrice(Math.abs(discount))}`);

// « Espèces + BaridiMob » ; « — » tant que rien n'est payé.
export const methodsText = (order: HistoryOrder) => (order.methods.length === 0 ? "—" : order.methods.map((method) => PAYMENT_METHOD_LABELS[method]).join(" + "));

export const dayText = (iso: string) => iso.split("-").reverse().join("/");

// Le canal en un mot (« Réservation » plutôt que « Réservation au magasin ») : la colonne reste étroite.
export const TYPE_SHORT: Record<OrderType, string> = { in_store: "Magasin", delivery: "Livraison", pickup: "Réservation", exchange: "Échange" };

// L'heure d'Alger (UTC+1 toute l'année) d'un instant : « 14h05 ».
const algiersTime = (instant: string) => {
  const date = new Date(Date.parse(instant) + 60 * 60 * 1000);
  return `${date.getUTCHours()}h${String(date.getUTCMinutes()).padStart(2, "0")}`;
};

// « Mer. 16 déc. » : le jour de la vente.
function saleDay(order: HistoryOrder): string {
  const day = order.saleDate ?? order.businessDate;
  const date = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`));
  return date.charAt(0).toUpperCase() + date.slice(1);
}

// Ce qui décrit un appareil vendu, après son nom : stockage, RAM (écrite : sinon on la confond avec le stockage), couleur.
// Neuf ou occasion a sa puce.
function productDetails(product: HistoryOrder["products"][number]): string {
  return [
    ...orderedEntries(product.options ?? {}, ["Stockage", "RAM", "Couleur"]).map(([key, value]) => (key === "RAM" ? `RAM ${value}` : value)),
    product.gift ? "Cadeau" : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

// La référence, et l'IMEI ou le numéro de série quand on le connaît.
export const productCodes = (product: HistoryOrder["products"][number]) =>
  [product.reference ? `Réf. ${product.reference}` : "", product.serialNumber ? `IMEI ${product.serialNumber}` : ""].filter(Boolean).join(" · ");

// Les appareils d'une vente, les uns sous les autres.
function Products({ order }: { order: HistoryOrder }) {
  return order.products.map((product, index) => (
    <span key={index} className="block min-w-0">
      <span className="block font-bold break-words">
        {product.quantity > 1 ? `${product.quantity} × ` : ""}
        {product.name}
      </span>
      <span className="flex flex-wrap items-center gap-1.5 text-sm break-words">
        {product.condition ? <ConditionBadge condition={product.condition} /> : null}
        {productDetails(product)}
      </span>
      {productCodes(product) ? <span className="block text-xs break-all text-ink-muted">{productCodes(product)}</span> : null}
    </span>
  ));
}

// La liste des ventes (16/12, demande de Mehdi) : un tableau, une ligne par vente, pour en parcourir des centaines. Toucher
// une ligne ouvre la vente avec tout son détail et ses documents (ticket, garantie, facture). Sur téléphone, le tableau ne
// tient pas : chaque vente y est une ligne resserrée.
export default function HistoryOrders({ orders, onOpen }: { orders: HistoryOrder[]; onOpen: (id: number) => void }) {
  const owner = useAdminRole() === "admin";
  if (orders.length === 0) return <EmptyState icon={CashIcon} title="Aucune vente" text="Une vente payée s'affichera ici, avec son ticket et sa garantie." />;
  return (
    <>
      <ul className="card divide-y divide-line md:hidden">
        {orders.map((order) => (
          <li key={order.id}>
            <button type="button" onClick={() => onOpen(order.id)} className="block w-full space-y-1 p-3 text-left">
              <span className="flex items-center justify-between gap-3">
                <span className="min-w-0 text-sm text-ink-muted">
                  {saleDay(order)}
                  {order.saleAt ? ` · ${algiersTime(order.saleAt)}` : ""} · {TYPE_SHORT[order.type]}
                </span>
                <span className="shrink-0 font-extrabold tabular-nums">{formatPrice(order.total)}</span>
              </span>
              <Products order={order} />
              <span className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 break-words">
                  {order.fullName} · <span className="tabular-nums">{order.phone}</span>
                </span>
                <ArrowRightIcon size={16} className="shrink-0 text-blue-ink" />
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="card hidden overflow-x-auto md:block">
        <table className="admin-table w-full">
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Appareil</th>
              <th scope="col">Client</th>
              <th scope="col">Vente</th>
              <th scope="col" className="text-right">
                Total
              </th>
              {owner ? (
                <th scope="col" className="hidden text-right xl:table-cell">
                  Bénéfice
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id} onClick={() => onOpen(order.id)}>
                <td className="whitespace-nowrap">
                  <span className="block font-semibold">{saleDay(order)}</span>
                  {order.saleAt ? <span className="block text-sm text-ink-muted">{algiersTime(order.saleAt)}</span> : null}
                </td>
                <td>
                  <Products order={order} />
                </td>
                <td>
                  <span className="block font-semibold break-words">{order.fullName}</span>
                  <span className="block text-sm whitespace-nowrap text-ink-muted tabular-nums">{order.phone}</span>
                  {order.wilaya ? <span className="block text-sm text-ink-muted">{[order.wilaya, order.commune].filter(Boolean).join(", ")}</span> : null}
                </td>
                <td className="whitespace-nowrap">
                  <span className="block font-semibold">{TYPE_SHORT[order.type]}</span>
                  <span className="block text-sm text-ink-muted">{methodsText(order)}</span>
                </td>
                <td className="text-right whitespace-nowrap">
                  <button type="button" onClick={() => onOpen(order.id)} aria-label={`Voir la vente ${order.reference} : ${formatPrice(order.total)}`} className="font-extrabold tabular-nums">
                    {formatPrice(order.total)}
                  </button>
                  <span className="flex items-center justify-end gap-1 text-sm text-blue-ink">
                    Détails
                    <ArrowRightIcon size={14} />
                  </span>
                </td>
                {owner ? (
                  <td className="hidden text-right whitespace-nowrap tabular-nums xl:table-cell" onClick={(event) => event.stopPropagation()}>
                    <Cost label="Bénéfice" id={PROFIT_KEY}>
                      {profitText(order)}
                    </Cost>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
