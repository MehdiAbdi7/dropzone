"use client";

import { useState, type FormEvent } from "react";
import Field from "@/components/ui/Field";
import { STATUS_LABELS, STATUS_STEPS } from "@/config/catalog";
import { errorMessage } from "@/lib/errors";
import type { OrderDetail } from "@/types/api";
import { useTrackOrderMutation } from "./ordersApi";
import StepsPreview from "./StepsPreview";

const STEPS = STATUS_STEPS.map(({ status, text }) => ({ title: STATUS_LABELS[status], text }));

// Le suivi sans compte : le numéro seul se devine (061226-01, 061226-02…), il faut aussi le
// téléphone. Les deux partent dans le corps d'une requête POST, jamais dans l'URL.
export default function TrackForm({ initialNumber, onFound }: { initialNumber?: string; onFound: (order: OrderDetail) => void }) {
  const [track, { error, isLoading }] = useTrackOrderMutation();
  const [number, setNumber] = useState(initialNumber ?? "");
  const [phone, setPhone] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      onFound(await track({ number: number.trim(), phone: phone.replace(/[\s.-]/g, "") }).unwrap());
    } catch {
      // L'erreur est affichée sous le formulaire.
    }
  }

  return (
    <div className="space-y-8">
      <form onSubmit={onSubmit} className="card neon-deco grid gap-4 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field id="number" label="Numéro de commande">
          <input
            id="number"
            className="input"
            required
            autoComplete="off"
            placeholder="061226-01"
            value={number}
            onChange={(event) => setNumber(event.target.value)}
          />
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
