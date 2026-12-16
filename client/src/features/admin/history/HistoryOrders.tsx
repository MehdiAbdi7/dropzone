import Link from "next/link";
import { PAYMENT_METHOD_LABELS } from "@/config/catalog";
import type { HistoryOrder } from "@/features/admin/api/historyApi";
import { Cost } from "@/features/admin/costs/CostGuard";
import { invoiceAvailable } from "@/features/admin/invoice/invoiceRules";
import { formatPrice } from "@/lib/format";
import { tradeInLine } from "@/lib/tradeIn";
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

// « Mer. 16 déc. · 14h05 » : le jour de la vente, et son heure quand on la connaît.
function saleWhen(order: HistoryOrder): string {
  const day = order.saleDate ?? order.businessDate;
  const date = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`));
  const when = date.charAt(0).toUpperCase() + date.slice(1);
  return order.saleAt ? `${when} · ${algiersTime(order.saleAt)}` : when;
}

// Ce qui décrit un appareil vendu, après son nom : stockage, couleur, neuf ou occasion, batterie.
function productDetails(product: HistoryOrder["products"][number]): string {
  return [
    ...Object.values(product.options ?? {}),
    product.condition === "refurbished" ? "Occasion" : product.condition === "new" ? "Neuf" : "",
    product.batteryHealth != null ? `Batterie ${product.batteryHealth} %` : "",
    product.gift ? "Cadeau" : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

// La liste des ventes (refaite le 16/12, pour les gérants) : une carte par vente, qui dit tout sans rien ouvrir. Quand et
// où, ce qui a été vendu (chaque appareil avec sa référence, son IMEI, sa batterie), qui l'a acheté (nom, téléphone,
// wilaya), comment il a payé. « Voir la vente » ouvre la commande entière ; la facture est à côté.
export default function HistoryOrders({ orders, onOpen }: { orders: HistoryOrder[]; onOpen: (id: number) => void }) {
  if (orders.length === 0) return <p className="card p-6 text-ink-muted">Aucune vente sur cette période.</p>;
  return (
    <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
      {orders.map((order) => {
        const place = [order.wilaya, order.commune].filter(Boolean).join(", ");
        return (
          <li key={order.id} className="card flex min-w-0 flex-col gap-3 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="inline-block rounded-full bg-blue-soft px-2.5 py-0.5 text-sm font-bold text-blue-ink">{TYPE_SHORT[order.type]}</span>
                <p className="mt-1 text-sm text-ink-muted">{saleWhen(order)}</p>
              </div>
              <p className="shrink-0 font-display text-xl font-extrabold tabular-nums">{formatPrice(order.total)}</p>
            </div>

            <ul className="space-y-2">
              {order.products.map((product, index) => (
                <li key={index} className="rounded-xl bg-surface-2 px-3 py-2">
                  <p className="font-bold break-words">
                    {product.quantity > 1 ? `${product.quantity} × ` : ""}
                    {product.name}
                  </p>
                  {productDetails(product) ? <p className="text-sm break-words">{productDetails(product)}</p> : null}
                  {product.reference || product.serialNumber ? (
                    <p className="text-sm break-all text-ink-muted">
                      {product.reference ? `Réf. ${product.reference}` : ""}
                      {product.reference && product.serialNumber ? " · " : ""}
                      {product.serialNumber ? `IMEI / N° de série ${product.serialNumber}` : ""}
                    </p>
                  ) : null}
                </li>
              ))}
              {order.tradeIns?.map((device, index) => (
                <li key={`reprise-${index}`} className="text-sm">
                  <span className="font-semibold">Reprise : </span>
                  {tradeInLine(device)}
                </li>
              ))}
            </ul>

            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="text-ink-muted">Client</dt>
              <dd className="min-w-0 font-semibold break-words">{order.fullName}</dd>
              <dt className="text-ink-muted">Téléphone</dt>
              <dd>
                <a href={`tel:${order.phone}`} className="font-semibold text-blue-ink underline tabular-nums">
                  {order.phone}
                </a>
              </dd>
              {place ? (
                <>
                  <dt className="text-ink-muted">Adresse</dt>
                  <dd className="min-w-0 break-words">{[place, order.address].filter(Boolean).join(" · ")}</dd>
                </>
              ) : null}
              <dt className="text-ink-muted">Payé</dt>
              <dd className="min-w-0 break-words">
                {methodsText(order)}
                {order.discount > 0 ? <span className="text-ink-muted"> · réduction {formatPrice(order.discount)}</span> : null}
              </dd>
              <dt className="text-ink-muted">Bénéfice</dt>
              <dd>
                <Cost label="Bénéfice" id={PROFIT_KEY}>
                  {profitText(order)}
                </Cost>
              </dd>
            </dl>

            <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3 text-sm">
              <button type="button" onClick={() => onOpen(order.id)} className="font-semibold text-blue-ink underline">
                Voir la vente {order.reference}
              </button>
              {invoiceAvailable(order) ? (
                <Link href={`/admin/facture/${order.id}`} target="_blank" className="font-semibold text-blue-ink underline">
                  Facture
                </Link>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
