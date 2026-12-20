"use client";

import { useState } from "react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useChangeStatusMutation, useReceiveAdvanceMutation, useSetAdvanceMutation, useShareBaridiNumberMutation, type AdminOrder } from "@/features/admin/api/ordersApi";
import CollectDelivery from "@/features/admin/deliveries/CollectDelivery";
import ReturnDelivery from "@/features/admin/deliveries/ReturnDelivery";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import NegotiatePrices from "./NegotiatePrices";
import ReceiptViewer from "./ReceiptViewer";
import ValidatePickup from "./ValidatePickup";
import { negotiationState } from "./negotiation";
import { unlimitedStage, unlimitedStageLabel } from "./reservationStage";

// Ce que le bouton d'une étape fait passer à l'état suivant. Les boutons ne proposent que les
// transitions autorisées, renvoyées par l'API (`allowedTransitions`).
const FORWARD_LABELS = {
  confirmed: "Confirmer (client appelé)",
  shipped: "Marquer expédiée",
  delivered: "Marquer livrée",
} as const;

// Les actions de l'étape où en est la commande, et seulement elles : chaque étape porte ses boutons.
// « Encaissée », « Récupérée » et « Retournée » ont leur propre bloc : l'une écrit l'argent (moyen de
// paiement), l'autre remet le stock et demande confirmation.
export default function StepActions({ order }: { order: AdminOrder }) {
  const [changeStatus, { isLoading, error }] = useChangeStatusMutation();
  // Les prix négociés, saisis par ligne : envoyés avec « Confirmer » ou « Valider la réservation ».
  const [prices, setPrices] = useState<Record<number, number>>({});
  const allowed = order.allowedTransitions;
  const forward = allowed.filter((status): status is keyof typeof FORWARD_LABELS => status in FORWARD_LABELS);
  const canCancel = allowed.includes("cancelled");
  const canReturn = allowed.includes("returned");
  const pickup = order.type === "pickup";
  // On ne négocie que le prix d'une commande dont l'argent n'est pas encore entré ; une commande
  // payée se corrige par « Modifier ».
  const canNegotiate =
    ["pending", "confirmed", "reserved"].includes(order.status) && !order.payments.some((payment) => payment.kind !== "correction");
  const negotiation = negotiationState(order.items, canNegotiate ? prices : {}, order.shippingFee);
  const setPrice = (itemId: number, value: number) => setPrices((current) => ({ ...current, [itemId]: value }));

  return (
    <div className="space-y-4">
      {order.status === "delivered" ? <CollectDelivery orderId={order.id} total={order.total} /> : null}

      {pickup && order.status === "reserved" && order.reservationMode === "unlimited" ? <AdvanceActions order={order} /> : null}

      {/* Un retrait avec avance ne se paie qu'une fois confirmé (avance reçue) : plus de « Récupérée » en sautant l'étape (20/12). */}
      {pickup && order.status === "reserved" && (order.reservationMode !== "unlimited" || order.advancePaidAt) ? (
        <ValidatePickup
          orderId={order.id}
          negotiation={negotiation}
          items={order.items}
          prices={prices}
          onPrice={setPrice}
          shippingFee={order.shippingFee}
          alreadyPaid={order.advancePaidAt ? (order.advanceAmount ?? 0) : 0}
        />
      ) : null}

      {forward.length > 0 ? (
        <div className="space-y-3">
          {/* La confirmation d'une livraison est le moment de négocier le prix. */}
          {canNegotiate && forward.includes("confirmed") ? (
            <NegotiatePrices items={order.items} prices={prices} onPrice={setPrice} shippingFee={order.shippingFee} />
          ) : null}
          <div className="flex flex-wrap gap-3">
            {forward.map((status) => (
              <button
                key={status}
                type="button"
                className="btn btn-primary"
                disabled={isLoading || (status === "confirmed" && negotiation.problem !== null)}
                onClick={() => changeStatus({ id: order.id, status, ...(status === "confirmed" ? { prices: negotiation.toSend } : {}) })}
              >
                {FORWARD_LABELS[status]}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {canReturn || canCancel ? (
        <div className="flex flex-wrap gap-3 border-t border-line pt-4">
          {canReturn ? <ReturnDelivery orderId={order.id} number={order.reference} /> : null}
          {canCancel ? (
            <ConfirmDialog
              trigger={pickup ? "Annuler la réservation" : "Annuler la commande"}
              title={`Annuler la commande ${order.reference} ?`}
              confirmLabel="Annuler la commande"
              onConfirm={() => changeStatus({ id: order.id, status: "cancelled" })}
            >
              Le stock de chaque article, cadeaux compris, est rendu. Une commande annulée ne peut plus changer.
            </ConfirmDialog>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="field-error">
          {errorMessage(error)}
        </p>
      ) : null}
    </div>
  );
}

// La réservation avec avance, côté magasin. 1) On appelle le client ; « Envoyer les numéros » rend BaridiMob et CCP
// visibles dans son suivi. 2) Il verse l'avance et envoie son reçu ; après vérification, « Confirmer la réservation »
// écrit l'avance dans l'argent du jour. 3) Au retrait, on n'encaisse que le reste.
function AdvanceActions({ order }: { order: AdminOrder }) {
  const [share, shareState] = useShareBaridiNumberMutation();
  const [receive, receiveState] = useReceiveAdvanceMutation();
  const stage = unlimitedStage(order) ?? "call";
  const [method, setMethod] = useState<"baridimob" | "ccp">("baridimob");
  const [change, changeState] = useSetAdvanceMutation();
  const [amount, setAmount] = useState(String(order.advanceAmount ?? ""));
  const error = shareState.error ?? receiveState.error ?? changeState.error;
  const advance = formatPrice(order.advanceAmount ?? 0);

  return (
    <section aria-label="Avance de la réservation" className="space-y-3 rounded-lg border border-line bg-surface-2 p-4">
      <p className="font-display font-bold">
        Réservation · avance {advance} · <span className={stage === "confirmed" ? "text-blue-ink" : "text-red"}>{unlimitedStageLabel(stage)}</span>
      </p>
      {/* Le reçu du client est ici, dans le bloc de la réservation (20/12). */}
      {order.receipt ? <ReceiptViewer order={order} /> : null}
      {stage !== "confirmed" ? (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void change({ id: order.id, amount: Number(amount) });
          }}
        >
          <label className="text-sm font-semibold">
            <span className="label">Avance de cette commande (DA)</span>
            <input className="input w-40" inputMode="numeric" value={amount} onChange={(event) => setAmount(event.target.value.replace(/\D/g, ""))} />
          </label>
          <button type="submit" className="btn btn-secondary" disabled={changeState.isLoading || Number(amount) <= 0 || Number(amount) === order.advanceAmount}>
            Changer l&apos;avance
          </button>
        </form>
      ) : null}
      {stage === "call" ? (
        <>
          <p className="text-sm text-ink-muted">
            Appelez le client et dites-lui d&apos;ouvrir le suivi de sa commande, puis envoyez-lui les numéros BaridiMob et CCP. Il aura alors 1 jour pour envoyer son reçu, sinon l&apos;appareil revient en vente.
          </p>
          <button type="button" className="btn btn-primary" disabled={shareState.isLoading} onClick={() => share(order.id)}>
            Envoyer les numéros
          </button>
        </>
      ) : null}
      {stage === "advance" ? (
        <>
          <p className="text-sm text-ink-muted">
            Numéros envoyés au client. Quand le versement de {advance} est arrivé, choisissez par où il est venu puis validez : il
            entre dans l&apos;argent du jour.
          </p>
          <div role="group" aria-label="Versement reçu par" className="segmented">
            {(["baridimob", "ccp"] as const).map((value) => (
              <button key={value} type="button" aria-pressed={method === value} onClick={() => setMethod(value)}>
                {value === "ccp" ? "CCP" : "BaridiMob"}
              </button>
            ))}
          </div>
          <p className="text-sm font-semibold">
            {!order.receipt
              ? "Le client n'a pas encore envoyé de reçu."
              : order.receipt.refusedAt
                ? "Reçu refusé, en attente d'un autre."
                : "Le client a envoyé son reçu : comparez-le avec « Voir le reçu » avant de confirmer."}
          </p>
          <ConfirmDialog
            trigger="Confirmer la réservation"
            title={`Confirmer la réservation ${order.reference} ?`}
            confirmLabel="Oui, l'avance est reçue"
            onConfirm={() => receive({ id: order.id, method })}
          >
            {advance} sont écrits dans l&apos;argent d&apos;aujourd&apos;hui ({method === "ccp" ? "CCP" : "BaridiMob"}), la réservation est validée
            et les photos envoyées au client sont effacées. Ce clic ne se défait pas.
          </ConfirmDialog>
        </>
      ) : null}
      {stage === "confirmed" ? (
        <p className="text-sm text-ink-muted">
          Avance reçue : la réservation est validée. Le client ne paiera que {formatPrice(order.total - (order.advanceAmount ?? 0))} à son
          passage.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="field-error">
          {errorMessage(error)}
        </p>
      ) : null}
    </section>
  );
}
