import type { ReactNode } from "react";
import { CONDITION_LABELS } from "@/config/catalog";
import { warrantyLabel } from "@/config/warranty";
import { formatDate, formatOptions, formatPrice } from "@/lib/format";
import { pickupLabel } from "@/lib/pickupLabel";
import type { OrderDetail } from "@/types/api";
import { advanceSplit, orderProgress, totalLabel, type OrderProgress } from "./orderProgress";
import OrderSlipSection from "./OrderSlipSection";
import OrderSnake from "./OrderSnake";
import { slipAvailable } from "./slipRows";

// Le détail d'une commande, partagé par le suivi invité et l'espace client.
// Depuis le 14/11, une commande peut être une réservation au magasin : ses propres étapes
// (réservée, récupérée), son créneau, et un message clair si la réservation a expiré.
// Depuis le 04/12 (demande de Mehdi), tout tient à l'écran sur ordinateur : l'avancement et les articles à gauche,
// le bon à droite ; sur téléphone, l'un sous l'autre. `action` : le lien ou le bouton pour en sortir.
export default function OrderDetailView({ order, action }: { order: OrderDetail; action?: ReactNode }) {
  const pickup = order.type === "pickup";
  const progress = orderProgress(order);
  const slip = slipAvailable(order);
  const split = advanceSplit(order);

  return (
    <div className={`mx-auto w-full space-y-4 ${slip ? "max-w-6xl" : "max-w-3xl"}`}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2 className="text-2xl">Commande n° {order.number}</h2>
          <p className="text-sm text-ink-muted">Passée le {formatDate(order.createdAt)}</p>
        </div>
        {action}
      </header>

      <div className={`grid items-start gap-4 ${slip ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]" : ""}`}>
        <div className="space-y-4">
          <ProgressCard progress={progress} />

          {pickup && order.pickupDate && order.pickupTime ? (
            <p className="rounded-lg border border-line bg-surface-2 p-4">
              Réservation au magasin <strong>{pickupLabel(order.pickupDate, order.pickupTime)}</strong>.
            </p>
          ) : null}

          {order.type === "pickup" && order.reservationMode === "unlimited" && order.status === "reserved" ? (
            <BaridiBlock order={order} />
          ) : null}

          <section aria-label="Articles" className="card neon-deco divide-y divide-line">
            {order.items.map((item) => (
              <div key={item.sku} className="flex flex-wrap justify-between gap-3 p-4 text-sm">
                <div>
                  <p className="font-semibold">
                    {item.quantity} × {item.name}
                  </p>
                  <p className="text-ink-muted">
                    {item.isGift ? "Offert" : CONDITION_LABELS[item.condition]}
                    {Object.keys(item.options).length ? `, ${formatOptions(item.options)}` : ""}
                  </p>
                  {item.conditionReport ? <p className="mt-1">{item.conditionReport}</p> : null}
                  {warrantyLabel(item.warrantyMonths) ? (
                    <p className="mt-1 font-semibold">{warrantyLabel(item.warrantyMonths)}</p>
                  ) : null}
                </div>
                <p className="font-semibold">{item.isGift ? "Offert" : formatPrice(item.unitPrice * item.quantity)}</p>
              </div>
            ))}
            <dl className="space-y-1 p-4 text-sm">
              {pickup ? null : (
                <div className="flex justify-between">
                  <dt className="text-ink-muted">Livraison ({order.wilaya})</dt>
                  <dd>{order.shippingFee === 0 ? "Offerte" : formatPrice(order.shippingFee)}</dd>
                </div>
              )}
              <div className="flex justify-between text-base">
                <dt className="font-semibold">{totalLabel(order)}</dt>
                <dd className="font-display font-bold">{formatPrice(order.total)}</dd>
              </div>
              {split ? (
                <>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-muted">{split.advanceLabel}</dt>
                    <dd className="whitespace-nowrap">{formatPrice(split.advance)}</dd>
                  </div>
                  <div className="flex justify-between gap-3 font-semibold">
                    <dt>{split.restLabel}</dt>
                    <dd className="whitespace-nowrap">{formatPrice(split.rest)}</dd>
                  </div>
                </>
              ) : null}
            </dl>
          </section>
        </div>

        {/* Le bon de commande (lot 6), à retélécharger quand on veut : image sur téléphone, impression ou PDF
            sur ordinateur. Pas pour une commande annulée, expirée ou retournée. */}
        {slip ? (
          <div className="card neon-deco p-4">
            <OrderSlipSection order={order} compact />
          </div>
        ) : null}
      </div>
    </div>
  );
}

// L'avancement : le serpent des étapes ; terminée, un grand bandeau vert qui le dit ; arrêtée, un message rouge.
function ProgressCard({ progress }: { progress: OrderProgress }) {
  if (progress.kind === "stopped") {
    return <p className="rounded-lg border border-red bg-red-soft p-4 font-semibold text-red">{progress.message}</p>;
  }
  const finished = progress.kind === "finished";
  const current = progress.steps.find((step) => step.state === "current");
  return (
    <section aria-label="Avancement de la commande" className={`card neon-deco space-y-3 p-4 ${finished ? "!border-green" : ""}`}>
      {finished ? (
        <div className="flex items-center gap-3 rounded-lg border border-green bg-green/15 p-3">
          <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-green text-2xl font-bold text-black">
            ✓
          </span>
          <div>
            <p className="font-display text-lg font-bold">{progress.title}</p>
            <p className="text-sm text-ink-muted">Il n&apos;y a plus rien à faire. Merci pour votre confiance !</p>
          </div>
        </div>
      ) : null}
      <OrderSnake steps={progress.steps} finished={finished} />
      {current ? (
        <p className="rounded-lg border border-red bg-red-soft p-3 text-center text-sm font-semibold">{current.text}</p>
      ) : null}
    </section>
  );
}

// La réservation illimitée vue par le client (18/11) : trois états. 1) le magasin n'a pas encore envoyé le
// numéro : il va appeler ; 2) le numéro est là : le client envoie l'avance ; 3) l'avance est reçue : confirmée.
function BaridiBlock({ order }: { order: OrderDetail }) {
  const advance = formatPrice(order.advanceAmount ?? 0);
  if (order.advancePaidAt) {
    return (
      <section aria-label="Réservation illimitée" className="rounded-lg border border-blue-ink bg-blue-soft p-4">
        <p className="font-display font-bold">Réservation confirmée</p>
        <p className="text-sm">
          Nous avons bien reçu votre avance de {advance}. Votre appareil est gardé pour vous : passez le chercher quand vous
          voulez, vous payerez seulement le reste ({formatPrice(order.total - (order.advanceAmount ?? 0))}).
        </p>
      </section>
    );
  }
  if (order.baridiNumber) {
    return (
      <section aria-label="Avance BaridiMob" className="space-y-2 rounded-lg border border-blue-ink bg-blue-soft p-4">
        <p className="font-display font-bold">Envoyez votre avance par BaridiMob</p>
        <p className="text-sm">
          Montant de l&apos;avance : <strong className="font-display text-lg">{advance}</strong>
        </p>
        <p className="text-sm">Numéro BaridiMob du magasin :</p>
        <p className="font-mono text-lg font-bold tracking-wide select-all">{order.baridiNumber}</p>
        <p className="text-sm text-ink-muted">
          Votre réservation est confirmée dès que le magasin reçoit l&apos;avance. Cette page se mettra à jour : rechargez-la
          pour voir l&apos;état.
        </p>
      </section>
    );
  }
  return (
    <section aria-label="Réservation illimitée" className="space-y-1 rounded-lg border border-line bg-surface-2 p-4">
      <p className="font-display font-bold">Réservation illimitée : en attente de l&apos;appel du magasin</p>
      <p className="text-sm">
        Le magasin vous appelle pour confirmer. Le numéro BaridiMob pour envoyer l&apos;avance de {advance} apparaîtra ici ensuite.
      </p>
    </section>
  );
}
