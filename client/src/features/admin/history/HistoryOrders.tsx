import Link from "next/link";
import { PAYMENT_METHOD_LABELS, STATUS_LABELS } from "@/config/catalog";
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

// Un article vendu, avec ce qui le distingue (stockage, couleur…).
export const productText = (product: HistoryOrder["products"][number]) =>
  [`${product.quantity} × ${product.name}`, ...Object.values(product.options ?? {}), product.gift ? "cadeau" : ""].filter(Boolean).join(" · ");

// Une page de la liste des commandes de l'Historique (refaite le 06/12). Chaque ligne ouvre la commande, où se trouvent
// Modifier et Supprimer. Un vrai tableau à partir de 1280 px ; en dessous, une carte par commande (deux colonnes dès la
// tablette), comme la page Commandes : la barre latérale prend de la place et onze colonnes n'y tiennent pas avant.
// Le paiement et la réduction ne s'ajoutent au tableau qu'à partir de 1536 px (ils sont sur les cartes et la feuille).
// Le bénéfice se débloque d'un seul code pour toute la page (`PROFIT_KEY`).
export default function HistoryOrders({ orders, onOpen }: { orders: HistoryOrder[]; onOpen: (id: number) => void }) {
  if (orders.length === 0) return <p className="card p-6 text-ink-muted">Aucune commande ne correspond.</p>;
  return (
    <>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:hidden">
        {orders.map((order) => (
          <li key={order.id} className="card flex flex-col">
            <button type="button" onClick={() => onOpen(order.id)} className="flex w-full flex-1 items-start gap-3 p-3.5 text-left">
              <span className="min-w-0 flex-1">
                <span className="font-display font-bold text-blue-ink">{order.reference}</span>
                <span className="block text-sm font-semibold">
                  {order.fullName} · {order.phone}
                </span>
                {order.products.map((product, index) => (
                  <span key={index} className="block text-sm">
                    {productText(product)}
                  </span>
                ))}
                <span className="block truncate text-xs text-ink-muted">
                  {TYPE_SHORT[order.type]} · {STATUS_LABELS[order.status]}
                </span>
                <span className="block truncate text-xs text-ink-muted">{methodsText(order)}</span>
                {order.tradeIns?.map((device, index) => (
                  <span key={index} className="block text-xs">
                    {tradeInLine(device)}
                  </span>
                ))}
              </span>
              <span className="shrink-0 text-right text-sm">
                <span className="block font-bold tabular-nums">{formatPrice(order.total)}</span>
                <span className="block text-xs text-ink-muted tabular-nums">payé {formatPrice(order.paid)}</span>
                <span className="block text-xs text-ink-muted">
                  bénéfice{" "}
                  <Cost label="Bénéfice" id={PROFIT_KEY}>
                    {profitText(order)}
                  </Cost>
                </span>
                {order.discount !== 0 ? <span className="block text-xs text-ink-muted tabular-nums">{discountText(order.discount)}</span> : null}
              </span>
            </button>
            {/* Un lien ne se met pas dans un bouton : la facture (lot 6) est sous la ligne cliquable. */}
            {invoiceAvailable(order) ? (
              <div className="border-t border-line px-3.5 py-2">
                <Link href={`/admin/facture/${order.id}`} target="_blank" className="text-sm font-semibold text-blue-ink underline">
                  Facture
                </Link>
              </div>
            ) : null}
          </li>
        ))}
      </ul>

      <div className="card hidden overflow-x-auto xl:block">
        <table className="admin-table">
          <thead>
            <tr>
              <th scope="col">Commande</th>
              <th scope="col">Client</th>
              <th scope="col">Canal</th>
              <th scope="col">Statut</th>
              <th scope="col" className="hidden 2xl:table-cell">
                Paiement
              </th>
              <th scope="col" className="text-right">
                Total
              </th>
              <th scope="col" className="text-right">
                Payé
              </th>
              <th scope="col" className="text-right">
                Bénéfice
              </th>
              <th scope="col" className="hidden text-right 2xl:table-cell">
                Réduction
              </th>
              <th scope="col">
                <span className="sr-only">Facture</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id} className="cursor-pointer hover:bg-surface-2" onClick={() => onOpen(order.id)}>
                <td>
                  <button type="button" onClick={() => onOpen(order.id)} className="font-display font-bold text-blue-ink">
                    {order.reference}
                  </button>
                </td>
                <td>
                  <span className="block max-w-40 truncate font-semibold">{order.fullName}</span>
                  <span className="text-xs text-ink-muted">{order.phone}</span>
                  {order.products.map((product, index) => (
                    <span key={index} className="block max-w-72 text-xs">
                      {productText(product)}
                    </span>
                  ))}
                </td>
                <td>
                  <span className="whitespace-nowrap">{TYPE_SHORT[order.type]}</span>
                  {order.tradeIns?.map((device, index) => (
                    <span key={index} className="block max-w-56 text-xs text-ink-muted">
                      {tradeInLine(device)}
                    </span>
                  ))}
                </td>
                <td className="whitespace-nowrap">{STATUS_LABELS[order.status]}</td>
                <td className="hidden 2xl:table-cell">{methodsText(order)}</td>
                <td className="whitespace-nowrap text-right font-bold tabular-nums">{formatPrice(order.total)}</td>
                <td className="whitespace-nowrap text-right tabular-nums">{formatPrice(order.paid)}</td>
                <td className="whitespace-nowrap text-right tabular-nums" onClick={(event) => event.stopPropagation()}>
                  <Cost label="Bénéfice" id={PROFIT_KEY}>
                    {profitText(order)}
                  </Cost>
                </td>
                <td className="hidden whitespace-nowrap text-right tabular-nums 2xl:table-cell">{discountText(order.discount)}</td>
                <td onClick={(event) => event.stopPropagation()}>
                  {invoiceAvailable(order) ? (
                    <Link
                      href={`/admin/facture/${order.id}`}
                      target="_blank"
                      aria-label={`Facture de ${order.fullName}, commande ${order.reference}`}
                      className="font-semibold text-blue-ink underline"
                    >
                      Facture
                    </Link>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
