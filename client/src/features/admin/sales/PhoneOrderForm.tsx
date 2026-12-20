"use client";

import { WILAYAS } from "@/config/wilayas";
import { canEdit } from "@/features/admin/access";
import { useAdminRole } from "@/features/admin/AdminRoleContext";
import { useReservationOfferQuery } from "@/features/orders/ordersApi";
import { formatPrice } from "@/lib/format";
import { reservationNote, type PhoneOrderDraft } from "./phoneOrder";

// Un nombre vide reste vide (NaN) : les frais laissés vides sont calculés par le serveur.
const toNumber = (text: string) => (text.trim() === "" ? Number.NaN : Number(text));

type Props = {
  draft: PhoneOrderDraft;
  onChange: (changes: Partial<PhoneOrderDraft>) => void;
  // Les frais que le serveur calculerait pour ce panier (aperçu), null tant qu'on ne les connaît pas.
  estimatedFee: number | null;
};

// Le contenu des fenêtres « Livraison » et « Réservation » de la commande prise par téléphone (19/11). Une
// réservation n'a rien à remplir (20/12) : la fenêtre rappelle seulement l'avance.
export default function PhoneOrderForm({ draft, onChange, estimatedFee }: Props) {
  return draft.fulfillment === "delivery" ? (
    <DeliveryFields draft={draft} onChange={onChange} estimatedFee={estimatedFee} />
  ) : (
    <ReservationFields />
  );
}

function DeliveryFields({ draft, onChange, estimatedFee }: Props) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          <span className="label">Wilaya</span>
          <select className="input" value={draft.wilaya} onChange={(event) => onChange({ wilaya: event.target.value })}>
            <option value="">Choisir…</option>
            {WILAYAS.map((wilaya, index) => (
              <option key={wilaya} value={wilaya}>
                {String(index + 1).padStart(2, "0")} {wilaya}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold">
          <span className="label">Commune</span>
          <input className="input" autoComplete="off" value={draft.commune} onChange={(event) => onChange({ commune: event.target.value })} />
        </label>
      </div>
      <label className="block text-sm font-semibold">
        <span className="label">Adresse</span>
        <input className="input" autoComplete="off" value={draft.address} onChange={(event) => onChange({ address: event.target.value })} />
      </label>
      <label className="block text-sm font-semibold">
        <span className="label">Frais de livraison (DA), facultatif</span>
        <input
          className="input w-40"
          inputMode="numeric"
          autoComplete="off"
          value={Number.isNaN(draft.shippingFee) ? "" : draft.shippingFee}
          onChange={(event) => onChange({ shippingFee: toNumber(event.target.value.replace(/\D/g, "")) })}
        />
        <span className="mt-1 block text-sm font-normal text-ink-muted">
          {estimatedFee === null
            ? "Laissez vide : les frais sont calculés comme sur le site."
            : `Laissez vide : calculés comme sur le site, ${formatPrice(estimatedFee)} pour ce panier.`}
        </span>
      </label>
    </div>
  );
}

function ReservationFields() {
  const { data: offer } = useReservationOfferQuery();
  const role = useAdminRole();
  if (!offer) return null;
  return offer.unlimitedAdvance === null ? (
    <p role="alert" className="field-error">
      La réservation n&apos;est pas disponible : réglez l&apos;avance et au moins un numéro dans Réglages.
    </p>
  ) : (
    <p className="rounded-lg border border-line bg-surface-2 p-3 text-sm">
      {reservationNote(canEdit(role, "/admin/commandes"), offer.unlimitedAdvance)}
    </p>
  );
}
