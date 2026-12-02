"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Field from "@/components/ui/Field";
import { errorMessage } from "@/lib/errors";
import { useResendCodeMutation, useVerifyRegistrationMutation } from "./authApi";
import { CODE_LENGTH, cleanCode, forgetPending, savePending, secondsLeft, type PendingSignup } from "./registration";

// Le deuxième temps de l'inscription (02/12) : le code reçu par email. Un seul champ (le collage et la proposition
// automatique du téléphone marchent), envoyé dès le sixième chiffre.
export default function CodeForm({ pending }: { pending: PendingSignup }) {
  const [verify, { isLoading, error, reset: clearError }] = useVerifyRegistrationMutation();
  const [resend, { isLoading: isResending, error: resendError, isSuccess: resent, reset: clearResend }] = useResendCodeMutation();
  const [code, setCode] = useState("");
  const [done, setDone] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const input = useRef<HTMLInputElement>(null);
  const wait = secondsLeft(pending.resendAt, now);

  useEffect(() => input.current?.focus(), []);

  // Le compte à rebours : une mise à jour par seconde, seulement tant qu'il reste du temps.
  useEffect(() => {
    if (wait === 0) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [wait]);

  async function submit(value: string) {
    if (value.length !== CODE_LENGTH || isLoading || done) return;
    clearResend();
    try {
      await verify({ registrationId: pending.registrationId, code: value }).unwrap();
      setDone(true);
      forgetPending();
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

  function change(text: string) {
    const next = cleanCode(text);
    setCode(next);
    if (next) clearError();
    if (next.length === CODE_LENGTH) void submit(next);
  }

  async function askAgain() {
    clearError();
    setCode("");
    try {
      const { resendIn } = await resend({ registrationId: pending.registrationId }).unwrap();
      const at = Date.now();
      setNow(at);
      savePending({ ...pending, resendAt: at + resendIn * 1000 });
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
    <form onSubmit={onSubmit} noValidate className="card neon-deco max-w-md space-y-4 p-6">
      <div className="space-y-1">
        <h2 className="text-xl">Vérifiez votre email</h2>
        <p className="text-sm text-ink-muted">
          Entrez le code à {CODE_LENGTH} chiffres envoyé à <strong className="wrap-anywhere text-ink">{pending.email}</strong>. Il est valable 10
          minutes. Rien reçu ? Regardez dans les courriers indésirables.
        </p>
      </div>
      <Field id="code" label="Code reçu par email" error={error ? errorMessage(error) : undefined}>
        <input
          ref={input}
          id="code"
          className="input text-center font-mono text-2xl tracking-[0.5em]"
          inputMode="numeric"
          // Le téléphone propose le code reçu au-dessus du clavier.
          autoComplete="one-time-code"
          value={code}
          readOnly={isLoading || done}
          onChange={(event) => change(event.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? "code-error" : undefined}
        />
      </Field>
      <button type="submit" className="btn btn-primary w-full" disabled={isLoading || done || code.length !== CODE_LENGTH}>
        {isLoading || done ? "Vérification…" : "Valider mon compte"}
      </button>
      <button type="button" className="btn btn-secondary w-full" disabled={wait > 0 || isResending || done} onClick={() => void askAgain()}>
        {isResending ? "Envoi…" : wait > 0 ? `Renvoyer un code (${wait} s)` : "Renvoyer un code"}
      </button>
      {resendError ? (
        <p role="alert" className="field-error">
          {errorMessage(resendError)}
        </p>
      ) : resent ? (
        <p role="status" className="text-sm font-semibold">
          Nouveau code envoyé. L&apos;ancien ne marche plus.
        </p>
      ) : null}
      <p className="text-sm text-ink-muted">
        Mauvaise adresse ?{" "}
        <button type="button" className="cursor-pointer text-blue-ink underline" onClick={() => savePending(null)}>
          Modifier mes informations
        </button>
      </p>
    </form>
  );
}
