"use client";

import { useEffect, useState } from "react";
import { errorMessage } from "@/lib/errors";
import { secondsLeft } from "./pendingCode";

// « Renvoyer un code », avec son compte à rebours et la réponse de l'API.
export default function ResendCode({
  resendAt,
  isLoading,
  disabled,
  error,
  sent,
  onResend,
}: {
  resendAt: number;
  isLoading: boolean;
  disabled: boolean;
  error: unknown;
  sent: boolean;
  onResend: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const wait = secondsLeft(resendAt, now);

  // Une mise à jour par seconde, seulement tant qu'il reste du temps. La première est immédiate : après un renvoi,
  // `resendAt` change et l'heure gardée ici date de la dernière fois.
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(() => {
      tick();
      if (Date.now() >= resendAt) window.clearInterval(timer);
    }, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [resendAt]);

  return (
    <>
      <button type="button" className="btn btn-secondary w-full" disabled={wait > 0 || isLoading || disabled} onClick={onResend}>
        {isLoading ? "Envoi…" : wait > 0 ? `Renvoyer un code (${wait} s)` : "Renvoyer un code"}
      </button>
      {error ? (
        <p role="alert" className="field-error">
          {errorMessage(error)}
        </p>
      ) : sent ? (
        <p role="status" className="text-sm font-semibold">
          Nouveau code envoyé. L&apos;ancien ne marche plus.
        </p>
      ) : null}
    </>
  );
}
