import type { ReactNode } from "react";
import { CalendarIcon, CallIcon, CheckIcon, PencilIcon, RouteIcon, UserIcon } from "@/components/ui/icons";
import type { AdminOrder } from "@/features/admin/api/ordersApi";
import { exchangeDifference, settledText } from "@/features/admin/exchange/exchange";
import { formatPrice } from "@/lib/format";
import { ArticlesCard } from "./OrderArticles";
import { receptionLabel } from "./orderLabels";

// Les infos d'une commande : le client et les montants (les articles : OrderArticles.tsx). Chaque étape les réunit dans
// <CallSheet>, l'onglet Détails y ajoute le compte du client et le détail du total.

// Le client et où il reçoit sa commande. Un appui sur le numéro lance l'appel sur téléphone. `full` : son compte en plus.
export function ClientSheet({ order, full = false }: { order: AdminOrder; full?: boolean }) {
  const delivery = order.type === "delivery";
  const Place = delivery ? RouteIcon : CalendarIcon;
  return (
    <section className="client-sheet" aria-label="Client">
      <p className="client-name">{order.fullName}</p>
      <a href={`tel:${order.phone}`} className="client-call">
        <CallIcon size={20} />
        {order.phone}
      </a>
      {/* Seule une livraison a une adresse : un retrait et une vente au magasin n'en ont pas. */}
      <Fact icon={<Place size={18} />}>{delivery ? `${order.address}, ${order.commune}, ${order.wilaya}` : receptionLabel(order)}</Fact>
      {order.note ? <Fact icon={<PencilIcon size={18} />}>« {order.note} »</Fact> : null}
      {order.limitationsAccepted ? <Fact icon={<CheckIcon size={18} />}>A accepté les limitations des occasions.</Fact> : null}
      {full ? <Fact icon={<UserIcon size={18} />}>{order.user ? order.user.email : "Commande sans compte"}</Fact> : null}
    </section>
  );
}

// Une information du client : son icône, puis le texte.
export const Fact = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
  <p className="fact-line">
    {icon}
    <span className="min-w-0 break-words">{children}</span>
  </p>
);

const Amount = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt>{label}</dt>
    <dd>{value}</dd>
  </div>
);

// Le total et ce qui le compose.
export function Amounts({ order }: { order: AdminOrder }) {
  // Un échange (lot 5) : l'argent réel est la DIFFÉRENCE entre ce que le magasin donne et la reprise, pas le total des
  // articles (« Encaissé : 2 500 DA » serait faux quand le magasin a rendu 147 500 DA). Plusieurs téléphones repris (30/11) :
  // la différence se calcule sur leur cumul.
  if (order.type === "exchange" && order.tradeIns.length > 0) {
    const tradeInsTotal = order.tradeIns.reduce((sum, tradeIn) => sum + tradeIn.price, 0);
    return (
      <section aria-label="Montants">
        <dl className="facts">
          <Amount label="Ce que le magasin donne" value={formatPrice(order.subtotal)} />
          {order.tradeIns.map((tradeIn) => (
            <Amount key={tradeIn.id} label={`Repris : ${tradeIn.deviceModel.brand} ${tradeIn.deviceModel.name}`} value={formatPrice(tradeIn.price)} />
          ))}
        </dl>
        <p className="mt-3 text-right font-display text-lg font-extrabold">{settledText(exchangeDifference(order.total, tradeInsTotal))}</p>
      </section>
    );
  }
  const totalLabel =
    order.status === "picked_up" || order.status === "collected" ? "Encaissé" : order.status === "returned" ? "Non encaissé (colis retourné)" : "À encaisser";
  return (
    <section aria-label="Montants">
      <dl className="facts">
        <Amount label="Articles" value={formatPrice(order.subtotal)} />
        {order.type === "delivery" ? <Amount label="Livraison" value={order.shippingFee === 0 ? "offerte" : formatPrice(order.shippingFee)} /> : null}
      </dl>
      <p className="amount-line mt-1">
        <span className="font-semibold">{totalLabel}</span>
        <strong>{formatPrice(order.total)}</strong>
      </p>
    </section>
  );
}

// Tout ce qu'il faut sous les yeux à chaque étape, avant les boutons : le client et où il reçoit sa commande, puis ce qu'il
// achète et ce qu'il paiera.
export function CallSheet({ order }: { order: AdminOrder }) {
  const fee = order.shippingFee;
  return (
    <div className="window-cols">
      <ClientSheet order={order} />
      <div className="space-y-4">
        <ArticlesCard order={order} />
        <p className="amount-line">
          <span>
            <span className="block font-semibold">À encaisser</span>
            {order.type === "delivery" ? <span className="text-sm text-ink-muted">{fee === 0 ? "Livraison offerte" : `Livraison ${formatPrice(fee)} comprise`}</span> : null}
          </span>
          <strong>{formatPrice(order.total)}</strong>
        </p>
      </div>
    </div>
  );
}
