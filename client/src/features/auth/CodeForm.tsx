"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { errorMessage } from "@/lib/errors";
import { rememberAccount } from "./accountMemory";
import { useResendCodeMutation, useVerifyRegistrationMutation } from "./authApi";
import CodeInput from "./CodeInput";
import { CODE_LENGTH, resendTime, signupStore, type PendingCode } from "./pendingCode";
import ResendCode from "./ResendCode";

// Le deuxième temps de l'inscription (02/12) : le code reçu par email, envoyé dès le sixième chiffre.
export default function CodeForm({ pending }: { pending: PendingCode }) {
  const [verify, { isLoading, error, reset: clearError }] = useVerifyRegistrationMutation();
  const [resend, { isLoading: isResending, error: resendError, isSuccess: resent, reset: clearResend }] = useResendCodeMutation();
  const [code, setCode] = useState("");
  const [done, setDone] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => input.current?.focus(), []);

  async function submit(value: string) {
    if (value.length !== CODE_LENGTH || isLoading || done) return;
    clearResend();
    try {
      rememberAccount(await verify({ registrationId: pending.requestId, code: value }).unwrap());
      setDone(true);
      signupStore.forget();
      // Un vrai chargement de page, comme après la connexion (LoginForm.tsx) : router.push pourrait rejouer la
      // réponse de /compte gardée d'avant, « va sur /connexion ».
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/compte");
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
      const { resendIn } = await resend({ registrationId: pending.requestId }).unwrap();
      signupStore.save({ ...pending, resendAt: resendTime(resendIn) });
    } catch {
      // Affiché sous le bouton (trop tôt, trop de demandes, inscription expirée…).
    }
    input.current?.focus();
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void submit(code);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="card neon-deco w-full max-w-md space-y-4 p-6">
      <div className="space-y-1">
        <h1 className="text-center text-2xl">Vérifiez votre email</h1>
        <p className="text-sm text-ink-muted">
          Entrez le code à {CODE_LENGTH} chiffres envoyé à <strong className="wrap-anywhere text-ink">{pending.email}</strong>. Il est valable
          10 minutes. Rien reçu ? Regardez dans les courriers indésirables.
        </p>
      </div>
      <CodeInput ref={input} value={code} onValue={change} readOnly={isLoading || done} error={error ? errorMessage(error) : undefined} />
      <button type="submit" className="btn btn-primary w-full" disabled={isLoading || done || code.length !== CODE_LENGTH}>
        {isLoading || done ? "Vérification…" : "Valider mon compte"}
      </button>
      <ResendCode
        resendAt={pending.resendAt}
        isLoading={isResending}
        disabled={done}
        error={resendError}
        sent={resent}
        onResend={() => void askAgain()}
      />
      <p className="text-sm text-ink-muted">
        Mauvaise adresse ?{" "}
        <button type="button" className="cursor-pointer text-blue-ink underline" onClick={() => signupStore.save(null)}>
          Modifier mes informations
        </button>
      </p>
    </form>
  );
}
