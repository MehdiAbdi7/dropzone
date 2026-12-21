import type { ReactNode } from "react";
import { formatDate, formatPrice } from "@/lib/format";
import { pickupLabel } from "@/lib/pickupLabel";
import type { OrderDetail, OrderPhoto, ReceiptState } from "@/types/api";
import { advanceSplit, orderProgress, totalLabel, type OrderProgress } from "./orderProgress";
import FreshShopOnStop from "./FreshShopOnStop";
import OrderLine from "./OrderLine";
import OrderPhotoGallery from "./OrderPhotoGallery";
import OrderSlipSection from "./OrderSlipSection";
import OrderSnake from "./OrderSnake";
import ReceiptUpload from "./ReceiptUpload";
import SlipDialog from "./SlipDialog";
import { slipAvailable } from "./slipRows";

// Le détail d'une commande, partagé par le suivi invité et l'espace client.
// Depuis le 14/11, une commande peut être une réservation au magasin : ses propres étapes
// (réservée, récupérée), son créneau, et un message clair si la réservation a expiré.
// Depuis le 05/12 (demande de Mehdi), le bon n'est plus affiché d'office : un bouton en tête l'ouvre dans une fenêtre,
// l'avancement et les articles se voient à l'arrivée. `action` : le lien ou le bouton pour en sortir.
export default function OrderDetailView({
  order,
  action,
  sendReceipt,
  photos = [],
}: {
  order: OrderDetail;
  action?: ReactNode;
  // Envoyer la photo du reçu BaridiMob (12/12) : sans lui, le bouton n'est pas proposé.
  sendReceipt?: (photo: Blob) => Promise<ReceiptState>;
  // Les photos de l'appareil ajoutées par le magasin (17/12).
  photos?: OrderPhoto[];
}) {
  const pickup = order.type === "pickup";
  const progress = orderProgress(order);
  const slip = slipAvailable(order);
  const split = advanceSplit(order);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2 className="text-2xl">Commande {order.reference}</h2>
          <p className="text-sm text-ink-muted">Passée le {formatDate(order.createdAt)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* Le bon de commande (lot 6), à retélécharger quand on veut : image sur téléphone, impression ou PDF sur
              ordinateur. Pas pour une commande annulée, expirée ou retournée. */}
          {slip ? (
            <SlipDialog label="Votre bon de commande" buttonLabel="Mon bon">
              <OrderSlipSection order={order} compact />
            </SlipDialog>
          ) : null}
          {action}
        </div>
      </header>

      <div className="space-y-4">
        <ProgressCard progress={progress} />
        {progress.kind === "stopped" ? <FreshShopOnStop /> : null}

        {pickup && order.pickupDate && order.pickupTime ? (
          <p className="rounded-lg border border-line bg-surface-2 p-4">
            Réservation au magasin <strong>{pickupLabel(order.pickupDate, order.pickupTime)}</strong>.
          </p>
        ) : null}

        {order.type === "pickup" && order.reservationMode === "unlimited" && order.status === "reserved" ? (
          <BaridiBlock order={order} sendReceipt={sendReceipt} />
        ) : null}

        <OrderPhotoGallery photos={photos} />

        <section aria-label="Articles" className="card neon-deco divide-y divide-line">
          {order.items.map((item) => (
            <OrderLine key={item.reference} item={item} total={order.total} />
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
function BaridiBlock({ order, sendReceipt }: { order: OrderDetail; sendReceipt?: (photo: Blob) => Promise<ReceiptState> }) {
  const advance = formatPrice(order.advanceAmount ?? 0);
  if (order.advancePaidAt) {
    return (
      <section aria-label="Réservation confirmée" className="space-y-3 rounded-lg border border-blue-ink bg-blue-soft p-4">
        <p className="font-display font-bold">Réservation confirmée</p>
        <p className="text-sm">
          Nous avons bien reçu votre avance. Votre appareil est gardé à votre nom : passez le chercher quand vous voulez.
        </p>
        <dl className="space-y-1 rounded-lg bg-surface-2 p-3 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-ink-muted">Total de la commande</dt>
            <dd className="whitespace-nowrap">{formatPrice(order.total)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-ink-muted">Avance déjà versée</dt>
            <dd className="whitespace-nowrap">{formatPrice(order.advanceAmount ?? 0)}</dd>
          </div>
          <div className="flex justify-between gap-3 border-t border-line pt-1 text-base font-semibold">
            <dt>Reste à payer au magasin</dt>
            <dd className="whitespace-nowrap font-display font-bold">{formatPrice(order.total - (order.advanceAmount ?? 0))}</dd>
          </div>
        </dl>
        <p className="text-sm text-ink-muted">Le reste se règle sur place, à la remise de l&apos;appareil.</p>
      </section>
    );
  }
  if (order.baridiNumber || order.ccpNumber) {
    return (
      <section aria-label="Avance à verser" className="space-y-2 rounded-lg border border-blue-ink bg-blue-soft p-4">
        <p className="font-display font-bold">Versez votre avance par BaridiMob ou CCP</p>
        <p className="text-sm">
          Montant de l&apos;avance : <strong className="font-display text-lg">{advance}</strong>
        </p>
        {[
          // Le logo officiel de l'application BaridiMob (App Store). Pas de logo officiel trouvé pour le CCP.
          { label: "BaridiMob (RIP)", number: order.baridiNumber, logo: "/paiement/baridimob.jpg" },
          { label: "CCP (compte et clé)", number: order.ccpNumber, logo: null },
        ].map(({ label, number, logo }) =>
          number ? (
            <div key={label} className="flex items-center gap-3">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logo} alt="" width={48} height={48} className="size-12 shrink-0 rounded-lg" />
              ) : null}
              <div className="min-w-0">
                <p className="text-sm">{label} :</p>
                <p className="font-mono text-lg font-bold tracking-wide break-all select-all">{number}</p>
              </div>
            </div>
          ) : null,
        )}
        {order.reservedUntil ? (
          <p role="alert" className="rounded-lg border border-red bg-red-soft p-3 text-sm font-semibold">
            Vous avez 1 jour : envoyez votre reçu avant le {formatDate(order.reservedUntil)}, sinon l&apos;appareil est remis en
            vente.
          </p>
        ) : null}
        <p className="text-sm text-ink-muted">
          Votre réservation est confirmée dès que le magasin reçoit l&apos;avance. Cette page se mettra à jour : rechargez-la
          pour voir l&apos;état.
        </p>
        {sendReceipt ? <ReceiptUpload receipt={order.receipt} send={sendReceipt} /> : null}
      </section>
    );
  }
  return (
    <section aria-label="Réservation en attente" className="space-y-1 rounded-lg border border-line bg-surface-2 p-4">
      <p className="font-display font-bold">En attente de l&apos;appel du magasin</p>
      <p className="text-sm">
        Le magasin vous appelle. Les numéros BaridiMob et CCP pour verser l&apos;avance de {advance} apparaîtront ici ensuite. Vous aurez alors 1 jour pour la verser et envoyer votre reçu, sinon l&apos;appareil est remis en vente.
      </p>
    </section>
  );
}
