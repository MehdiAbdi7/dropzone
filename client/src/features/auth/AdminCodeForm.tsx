"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { errorMessage } from "@/lib/errors";
import { useResendLoginCodeMutation, useVerifyLoginMutation, type AdminChallenge } from "./authApi";
import CodeInput from "./CodeInput";
import { enterAccount } from "./enterAccount";
import { CODE_LENGTH, resendTime } from "./pendingCode";
import ResendCode from "./ResendCode";
import SpamHint from "./SpamHint";

// Le deuxième temps de la connexion administrateur (12/12) : le code reçu par email, envoyé dès le sixième chiffre.
// Rien n'est gardé dans le navigateur : recharger la page ramène au mot de passe.
export default function AdminCodeForm({ challenge, onBack }: { challenge: AdminChallenge; onBack: () => void }) {
  const [verify, { isLoading, error, reset: clearError }] = useVerifyLoginMutation();
  const [resend, { isLoading: isResending, error: resendError, isSuccess: resent, reset: clearResend }] = useResendLoginCodeMutation();
  const [code, setCode] = useState("");
  const [done, setDone] = useState(false);
  const [resendAt, setResendAt] = useState(() => resendTime(challenge.resendIn));
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => input.current?.focus(), []);

  async function submit(value: string) {
    if (value.length !== CODE_LENGTH || isLoading || done) return;
    clearResend();
    try {
      const user = await verify({ loginId: challenge.loginId, code: value }).unwrap();
      setDone(true);
      enterAccount(user);
    } catch {
      // Le message de l'API s'affiche sous le champ, qui se vide pour une nouvelle saisie.
      setCode("");
      input.current?.focus();
    }
  }

  function change(next: string) {
    setCode(next);
    if (next) clearError();
    if (next.length === CODE_LENGTH) void submit(next);
  }

  async function askAgain() {
    clearError();
    setCode("");
    try {
      const { resendIn } = await resend({ loginId: challenge.loginId }).unwrap();
      setResendAt(resendTime(resendIn));
    } catch {
      // Affiché sous le bouton (trop tôt, trop de demandes, demande expirée…).
    }
    input.current?.focus();
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void submit(code);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="card neon-deco space-y-4 p-6">
      <div className="space-y-1">
        <h1 className="text-center text-2xl">Code de sécurité</h1>
        <p className="text-sm text-ink-muted">
          Entrez le code à {CODE_LENGTH} chiffres envoyé à <strong className="wrap-anywhere text-ink">{challenge.email}</strong>. Il est valable
          10 minutes.
        </p>
      </div>
      <SpamHint />
      <CodeInput ref={input} value={code} onValue={change} readOnly={isLoading || done} error={error ? errorMessage(error) : undefined} />
      <button type="submit" className="btn btn-primary w-full" disabled={isLoading || done || code.length !== CODE_LENGTH}>
        {isLoading || done ? "Vérification…" : "Se connecter"}
      </button>
      <ResendCode resendAt={resendAt} isLoading={isResending} disabled={done} error={resendError} sent={resent} onResend={() => void askAgain()} />
      <p className="text-sm text-ink-muted">
        <button type="button" className="cursor-pointer text-blue-ink underline" onClick={onBack}>
          Retour à la connexion
        </button>
      </p>
    </form>
  );
}
