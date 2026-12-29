"use client";

import { useEffect, useState, type FormEvent } from "react";
import Field from "@/components/ui/Field";
import { STATUS_LABELS, STATUS_STEPS } from "@/config/catalog";
import { errorMessage } from "@/lib/errors";
import type { OrderDetail } from "@/types/api";
import { useLastOrder } from "./lastOrder";
import { useTrackOrderMutation } from "./ordersApi";
import StepsPreview from "./StepsPreview";
import TrackNumberInput from "./TrackNumberInput";

const STEPS = STATUS_STEPS.map(({ status, text }) => ({ title: STATUS_LABELS[status], text }));

// Le suivi sans compte : le numéro seul se devine (061226-01, 061226-02…), il faut aussi le
// téléphone. Les deux partent dans le corps d'une requête POST, jamais dans l'URL.
export default function TrackForm({ initialNumber, initialPhone, onFound }: { initialNumber?: string; initialPhone?: string; onFound: (order: OrderDetail, phone: string) => void }) {
  const [track, { error, isLoading }] = useTrackOrderMutation();
  const [number, setNumber] = useState(initialNumber ?? "");
  const [phone, setPhone] = useState(initialPhone ?? "");
  // La dernière commande passée d'ici (10/12) : son téléphone est connu, elle s'ouvre sans rien saisir.
  const last = useLastOrder();
  // Le lien reçu par email apporte aussi le téléphone (29/12).
  const knownPhone = initialPhone ?? (last && last.reference === initialNumber ? last.phone : undefined);
  useEffect(() => {
    if (!knownPhone || !initialNumber) return;
    // Un échec s'affiche sous le formulaire, comme une saisie.
    track({ number: initialNumber, phone: knownPhone })
      .unwrap()
      .then((found) => onFound(found, knownPhone), () => {});
  }, [knownPhone, initialNumber, track, onFound]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      const cleanPhone = phone.replace(/[\s.-]/g, "");
      onFound(await track({ number: number.trim(), phone: cleanPhone }).unwrap(), cleanPhone);
    } catch {
      // L'erreur est affichée sous le formulaire.
    }
  }

  return (
    <div className="space-y-8">
      <form onSubmit={onSubmit} className="card neon-deco grid gap-4 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field id="number" label="Numéro de commande">
          <TrackNumberInput id="number" value={number} onChange={setNumber} />
        </Field>
        <Field id="track-phone" label="Téléphone">
          <input
            id="track-phone"
            className="input"
            type="tel"
            required
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
          />
        </Field>
        <button type="submit" className="btn btn-primary" disabled={isLoading}>
          {isLoading ? "Recherche…" : "Suivre"}
        </button>
      </form>
      {error ? (
        <p role="alert" className="field-error text-center">
          {errorMessage(error, "Aucune commande ne correspond à ce numéro et ce téléphone.")}
        </p>
      ) : null}
      <StepsPreview title="Les étapes de votre commande" steps={STEPS} />
    </div>
  );
}
