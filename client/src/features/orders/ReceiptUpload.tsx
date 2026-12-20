"use client";

import { useEffect, useRef, useState } from "react";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import type { ReceiptState } from "@/types/api";
import { shrinkReceipt } from "./receiptPhoto";

// Sous le numéro BaridiMob du suivi (12/12) : le client envoie la photo de son reçu, le magasin la retrouve sur sa commande
// puis confirme l'avance. La photo choisie est d'abord montrée : elle ne part qu'après confirmation. `send` envoie la photo (par numéro + téléphone, ou depuis le compte). Le suivi dit où en est le
// reçu : envoyé, ou refusé avec le motif du magasin (le client en renvoie un autre).
export default function ReceiptUpload({ receipt, send }: { receipt: ReceiptState | null | undefined; send: (photo: Blob) => Promise<ReceiptState> }) {
  const input = useRef<HTMLInputElement>(null);
  const [sent, setSent] = useState<ReceiptState | null>(null);
  const [busy, setBusy] = useState(false);
  // La photo choisie, pas encore envoyée : ce qui partira (déjà réduite) et son adresse locale pour l'aperçu.
  const [picked, setPicked] = useState<{ photo: Blob; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const state = sent ?? receipt ?? null;
  const waiting = state !== null && state.refusedAt === null;

  // L'adresse locale garde la photo en mémoire : on la libère quand la photo change ou que l'écran se ferme.
  useEffect(() => {
    if (!picked) return;
    return () => URL.revokeObjectURL(picked.url);
  }, [picked]);

  async function onPick(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      const photo = await shrinkReceipt(file);
      setPicked({ photo, url: URL.createObjectURL(photo) });
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Cette photo n'a pas pu être lue, choisissez-en une autre.");
    } finally {
      // Sans ça, choisir deux fois le même fichier ne déclenche rien.
      if (input.current) input.current.value = "";
    }
  }

  async function onConfirm() {
    if (!picked) return;
    setBusy(true);
    setError(null);
    try {
      setSent(await send(picked.photo));
      setPicked(null);
    } catch (problem) {
      // La photo reste choisie : le client peut réessayer sans la reprendre.
      setError(errorMessage(problem, "L'envoi a échoué, réessayez."));
    } finally {
      setBusy(false);
    }
  }

  const choose = () => input.current?.click();

  return (
    <div className="space-y-2 border-t border-blue-ink/30 pt-3">
      {waiting ? (
        <div role="status" className="rounded-lg border border-blue-ink bg-surface p-3">
          <p className="font-display font-bold">✓ Reçu envoyé, en cours de vérification</p>
          <p className="text-sm">
            Envoyé le {formatDate(state.uploadedAt)}. Le magasin le vérifie puis confirme votre avance, vous n&apos;avez rien
            d&apos;autre à faire.
          </p>
        </div>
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
        aria-label="Photo du reçu de versement"
        onChange={(event) => onPick(event.target.files?.[0])}
      />
      {picked ? (
        <div className="space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- aperçu d'un fichier local, rien à optimiser */}
          <img src={picked.url} alt="Aperçu de votre reçu" className="max-h-64 w-auto rounded-lg border border-line" />
          <p className="text-sm">Vérifiez que le montant et la date se lisent bien, puis confirmez.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" disabled={busy} onClick={onConfirm}>
              {busy ? "Envoi…" : "Confirmer l'envoi"}
            </button>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={choose}>
              Changer de photo
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn btn-secondary" onClick={choose}>
          {waiting ? "Envoyer un autre reçu" : "Choisir la photo de mon reçu"}
        </button>
      )}
      {error ? (
        <p role="alert" className="field-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
