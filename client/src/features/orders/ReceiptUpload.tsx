"use client";

import { useRef, useState } from "react";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import type { ReceiptState } from "@/types/api";
import { shrinkReceipt } from "./receiptPhoto";

// Sous le numéro BaridiMob du suivi (12/12) : le client envoie la photo de son reçu, le magasin la retrouve sur sa commande
// puis confirme l'avance. `send` envoie la photo (par numéro + téléphone, ou depuis le compte). Le suivi dit où en est le
// reçu : envoyé, ou refusé avec le motif du magasin (le client en renvoie un autre).
export default function ReceiptUpload({ receipt, send }: { receipt: ReceiptState | null | undefined; send: (photo: Blob) => Promise<ReceiptState> }) {
  const input = useRef<HTMLInputElement>(null);
  const [sent, setSent] = useState<ReceiptState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const state = sent ?? receipt ?? null;
  const waiting = state !== null && state.refusedAt === null;

  async function onPick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      setSent(await send(await shrinkReceipt(file)));
    } catch (problem) {
      setError(problem instanceof Error && !("status" in problem) ? problem.message : errorMessage(problem, "L'envoi a échoué, réessayez."));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="space-y-2 border-t border-blue-ink/30 pt-3">
      {waiting ? (
        <p role="status" className="text-sm font-semibold">
          Reçu envoyé le {formatDate(state.uploadedAt)} : le magasin le vérifie et confirme votre avance.
        </p>
      ) : (
        <>
          {state?.refusedAt ? (
            <p role="alert" className="field-error">
              Le magasin n&apos;a pas pu valider votre reçu : {state.refusalReason}. Envoyez-en un autre.
            </p>
          ) : (
            <p className="text-sm">Après le virement, envoyez la photo de votre reçu : le magasin confirme plus vite.</p>
          )}
        </>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label="Photo du reçu BaridiMob"
        onChange={(event) => onPick(event.target.files?.[0])}
      />
      <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? "Envoi…" : waiting ? "Envoyer un autre reçu" : "Envoyer la photo de mon reçu"}
      </button>
      {error ? (
        <p role="alert" className="field-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
