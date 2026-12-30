"use client";

import { useState, type FormEvent } from "react";
import Field from "@/components/ui/Field";
import { STATUS_LABELS, STATUS_STEPS } from "@/config/catalog";
import { errorMessage } from "@/lib/errors";
import type { OrderDetail } from "@/types/api";
import { useTrackOrderMutation } from "./ordersApi";
import StepsPreview from "./StepsPreview";
import TrackNumberInput from "./TrackNumberInput";

const STEPS = STATUS_STEPS.map(({ status, text }) => ({ title: STATUS_LABELS[status], text }));

// Le suivi sans compte : le numéro seul se devine (061226-01, 061226-02…), il faut aussi le
// téléphone. Les deux partent dans le corps d'une requête POST, jamais dans l'URL.
// `openingError` : la commande demandée par l'adresse n'a pas pu s'ouvrir, l'échec s'affiche comme après une saisie.
export default function TrackForm({ initialNumber, initialPhone, openingError, onFound }: { initialNumber?: string; initialPhone?: string; openingError?: unknown; onFound: (order: OrderDetail, phone: string) => void }) {
  const [track, { error: searchError, isLoading, isUninitialized }] = useTrackOrderMutation();
  const error = isUninitialized ? openingError : searchError;
  const [number, setNumber] = useState(initialNumber ?? "");
  const [phone, setPhone] = useState(initialPhone ?? "");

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
