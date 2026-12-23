import { useIsOwner } from "@/features/admin/AdminRoleContext";
import { PAYMENT_METHOD_LABELS } from "@/config/catalog";
import type { AdminOrder } from "@/features/admin/api/ordersApi";
import { Cost } from "@/features/admin/costs/CostGuard";
import { formatDate, formatPrice } from "@/lib/format";

const KIND_LABELS: Record<string, string> = {
  sale: "Vente au magasin",
  pickup: "Réservation payée",
  delivery: "Livraison encaissée",
  exchange: "Échange",
  correction: "Correction",
};

// L'argent d'une commande : ce qui est payé (net des corrections), chaque mouvement du journal,
// et le bénéfice. « Bénéfice inconnu » quand un prix d'achat manque : jamais un faux chiffre.
export default function OrderMoney({ order }: { order: AdminOrder }) {
  const owner = useIsOwner();
  return (
    <section aria-labelledby="money-title">
      <h3 id="money-title" className="text-base">
        Argent
      </h3>
      <dl className="facts">
        <div>
          <dt>Payé</dt>
          <dd>{formatPrice(order.paid)}</dd>
        </div>
        {owner ? (
          <div>
            <dt>Bénéfice</dt>
            <dd>
              <Cost label="Bénéfice">{order.profit === null ? "inconnu (prix d'achat manquant)" : formatPrice(order.profit)}</Cost>
            </dd>
          </div>
        ) : null}
        {/* La réduction accordée par rapport au prix catalogue (lot 3), quand il y en a une. */}
        {order.discount !== 0 ? (
          <div>
            <dt>{order.discount > 0 ? "Réduction accordée" : "Supplément sur le catalogue"}</dt>
            <dd>{formatPrice(Math.abs(order.discount))}</dd>
          </div>
        ) : null}
        {/* Chaque mouvement du journal. */}
        {order.payments.map((payment) => (
          <div key={payment.id}>
            <dt>
              {KIND_LABELS[payment.kind] ?? payment.kind}, {PAYMENT_METHOD_LABELS[payment.method]}
              <span className="block text-xs">{formatDate(payment.createdAt)}</span>
            </dt>
            <dd className={payment.amount < 0 ? "text-red" : undefined}>
              {payment.amount > 0 ? "+" : ""}
              {formatPrice(payment.amount)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
