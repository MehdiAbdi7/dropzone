import type { ReactNode } from "react";
import { AlertIcon, CallIcon, CheckIcon, ClipboardCheckIcon, HomeIcon, RouteIcon, PackageIcon, StoreIcon, TruckIcon, WalletIcon } from "@/components/ui/icons";
import { formatDate, formatPrice } from "@/lib/format";
import { pickupLabel } from "@/lib/pickupLabel";
import type { OrderDetail, OrderPhoto, ReceiptState } from "@/types/api";
import { advanceSplit, orderProgress, totalLabel, type OrderProgress } from "./orderProgress";
import FreshShopOnStop from "./FreshShopOnStop";
import OrderLine from "./OrderLine";
import OrderPhotoGallery from "./OrderPhotoGallery";
import OrderSlipSection from "./OrderSlipSection";
import OrderSteps from "./OrderSteps";
import { statusTone, TONE_GLOW, TONE_SOLID, TONE_TEXT, type Tone } from "./orderTone";
import ReceiptUpload from "./ReceiptUpload";
import SlipDialog from "./SlipDialog";
import { storePhones } from "./repairTrack";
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
    <div className="mx-auto w-full max-w-4xl space-y-4">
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

      {/* Un seul bloc (27/12, demande de Mehdi) : l'état, les étapes, puis l'article et le paiement. */}
      <div className="card neon-deco overflow-hidden">
        <ProgressCard progress={progress} />
        <div className="space-y-4 border-t border-line p-4 empty:hidden sm:px-5">
        {progress.kind === "stopped" ? <FreshShopOnStop /> : null}

        {pickup && order.pickupDate && order.pickupTime ? (
          <p className="rounded-lg border border-line bg-surface-2 p-4">
            Réservation au magasin <strong>{pickupLabel(order.pickupDate, order.pickupTime)}</strong>.
          </p>
        ) : null}

        {order.type === "pickup" && order.reservationMode === "unlimited" && order.status === "reserved" ? (
          <BaridiBlock order={order} sendReceipt={sendReceipt} />
        ) : null}

        </div>

        {/* Ce qu'on a commandé à gauche, ce qu'on paie à droite ; sur téléphone, l'un sous l'autre. */}
        <div className="grid border-t border-line lg:grid-cols-[minmax(0,1fr)_19rem]">
          <div className="min-w-0">
            <section aria-label="Articles" className="divide-y divide-line">
              {order.items.map((item) => (
                <OrderLine key={item.reference} item={item} total={order.total} />
              ))}
            </section>
            <OrderPhotoGallery photos={photos} />
          </div>

          <aside className="space-y-4 border-t border-line p-4 sm:p-5 lg:border-t-0 lg:border-l" aria-label="Paiement et contact">
            <dl className="space-y-1">
              <dt className="flex items-center gap-2 text-sm text-ink-muted">
                <span aria-hidden="true" className="text-green">
                  <WalletIcon size={18} />
                </span>
                {totalLabel(order)}
              </dt>
              <dd className="font-display text-2xl font-extrabold tabular-nums">{formatPrice(order.total)}</dd>
              {pickup ? null : (
                <dd className="text-sm text-ink-muted">
                  {order.shippingFee === 0 ? "Livraison offerte" : `Livraison comprise : ${formatPrice(order.shippingFee)}`}
                </dd>
              )}
            </dl>
            {split ? (
              <dl className="space-y-1 border-t border-line pt-3 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">{split.advanceLabel}</dt>
                  <dd className="whitespace-nowrap">{formatPrice(split.advance)}</dd>
                </div>
                <div className="flex justify-between gap-3 font-semibold">
                  <dt>{split.restLabel}</dt>
                  <dd className="whitespace-nowrap">{formatPrice(split.rest)}</dd>
                </div>
              </dl>
            ) : null}
            {!pickup && order.wilaya ? (
              <p className="flex items-center gap-2.5 border-t border-line pt-3 text-sm">
                <span aria-hidden="true" className="shrink-0 text-blue-ink">
                  <RouteIcon size={20} />
                </span>
                <span>
                  <span className="block text-ink-muted">Livraison vers</span>
                  <strong>{[order.commune, order.wilaya].filter(Boolean).join(", ")}</strong>
                </span>
              </p>
            ) : null}
            <div className="space-y-2 border-t border-line pt-3">
              <p className="text-sm text-ink-muted">Une question ? Appelez le magasin</p>
              {storePhones().map((phone) => (
                <a key={phone.label} className="btn btn-secondary w-full justify-start gap-3" href={`tel:${phone.number.replace(/\s/g, "")}`}>
                  <span aria-hidden="true" className="text-green">
                    <CallIcon size={20} />
                  </span>
                  <span className="text-left leading-tight">
                    <span className="block text-xs text-ink-muted">{phone.label}</span>
                    <span className="block tabular-nums">{phone.number}</span>
                  </span>
                </a>
              ))}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

// Le titre en grand et l'icône de chaque étape.
const LOOK = {
  pending: { headline: "Commande reçue", icon: ClipboardCheckIcon },
  confirmed: { headline: "Votre colis se prépare", icon: PackageIcon },
  shipped: { headline: "Votre colis est en route", icon: TruckIcon },
  delivered: { headline: "Colis livré", icon: HomeIcon },
  reserved: { headline: "Votre appareil est réservé", icon: StoreIcon },
  picked_up: { headline: "Appareil récupéré", icon: WalletIcon },
} as const;
const lookOf = (status: string) => LOOK[status as keyof typeof LOOK] ?? LOOK.pending;

// L'avancement : où en est la commande en grand, puis la barre des étapes ; arrêtée, un message rouge.
function ProgressCard({ progress }: { progress: OrderProgress }) {
  if (progress.kind === "stopped") {
    return (
      <p className="flex items-center gap-3 bg-red-soft p-4 font-semibold text-red">
        <AlertIcon size={22} />
        {progress.message}
      </p>
    );
  }
  const finished = progress.kind === "finished";
  const index = progress.steps.findIndex((step) => step.state === "current");
  const current = progress.steps[index];
  const next = progress.steps[index + 1];
  const tone: Tone = finished || !current ? "green" : statusTone(current.status);
  const Icon = finished || !current ? CheckIcon : lookOf(current.status).icon;
  // Réservation avec avance : « Confirmée » reste « réservée » pour l'API, son titre la distingue.
  const headline = finished ? progress.title : current?.title === "Confirmée" ? "Votre réservation est confirmée" : lookOf(current?.status ?? "").headline;

  return (
    <section aria-label="Avancement de la commande" className={`space-y-5 bg-linear-to-b to-transparent p-4 sm:p-5 ${TONE_GLOW[tone]}`}>
      <div className="flex items-center gap-4">
        <span aria-hidden="true" className={`grid size-11 shrink-0 place-items-center rounded-full sm:size-14 ${TONE_SOLID[tone]}`}>
          <Icon size={28} />
        </span>
        <div className="min-w-0">
          {finished ? null : (
            <p className="text-sm text-ink-muted">
              Étape {index + 1} sur {progress.steps.length}
            </p>
          )}
          <p className={`font-display text-xl font-extrabold sm:text-2xl ${TONE_TEXT[tone]}`}>{headline}</p>
          <p className="text-sm">{finished ? "Il n'y a plus rien à faire. Merci pour votre confiance !" : current?.text}</p>
          {next && !finished ? <p className="text-sm text-ink-muted">Étape suivante : {next.title.toLowerCase()}.</p> : null}
        </div>
      </div>
      <OrderSteps tone={tone} steps={progress.steps.map((step) => ({ label: step.title, state: step.state, icon: lookOf(step.status).icon }))} />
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
