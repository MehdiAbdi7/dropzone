"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Field from "@/components/ui/Field";
import PasswordInput from "@/components/ui/PasswordInput";
import { homeFor } from "@/features/admin/access";
import { errorMessage, fieldErrors } from "@/lib/errors";
import { rememberAccount } from "./accountMemory";
import { useResendResetCodeMutation, useResetPasswordMutation } from "./authApi";
import CodeInput from "./CodeInput";
import { CODE_LENGTH, resendTime, resetStore, type PendingCode } from "./pendingCode";
import ResendCode from "./ResendCode";

// Le code et le nouveau mot de passe partent ensemble : pas d'envoi automatique au sixième chiffre.
export default function ResetPasswordForm({ pending }: { pending: PendingCode }) {
  const [resetPassword, { isLoading, error, reset: clearError }] = useResetPasswordMutation();
  const [resend, { isLoading: isResending, error: resendError, isSuccess: resent, reset: clearResend }] = useResendResetCodeMutation();
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const ready = code.length === CODE_LENGTH && password.length >= 8;
  const passwordError = fieldErrors(error).newPassword?.[0];

  useEffect(() => input.current?.focus(), []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready || isLoading || done) return;
    clearResend();
    try {
      const user = await resetPassword({ resetId: pending.requestId, code, newPassword: password }).unwrap();
      rememberAccount(user);
      setDone(true);
      resetStore.forget();
      // Un vrai chargement de page, comme après la connexion : le cookie vient de changer.
      window.location.assign(homeFor(user.role));
    } catch {
      // Le code se retape, le mot de passe choisi reste.
      setCode("");
      input.current?.focus();
    }
  }

  async function askAgain() {
    clearError();
    setCode("");
    try {
      const { resendIn } = await resend({ resetId: pending.requestId }).unwrap();
      resetStore.save({ ...pending, resendAt: resendTime(resendIn) });
    } catch {
      // Affiché sous le bouton.
    }
    input.current?.focus();
  }

  return (
    <form onSubmit={submit} noValidate className="card neon-deco w-full max-w-md space-y-4 p-6">
      <div className="space-y-1">
        <h2 className="text-xl">Vérifiez votre email</h2>
        <p className="text-sm text-ink-muted">
          Entrez le code envoyé à <strong className="wrap-anywhere text-ink">{pending.email}</strong>, puis votre nouveau mot de passe. Le code
          est valable 10 minutes. Rien reçu ? Regardez dans les courriers indésirables.
        </p>
      </div>
      {/* L'adresse, cachée : les gestionnaires de mots de passe savent à quel compte ranger le nouveau. */}
      <input type="email" autoComplete="username" value={pending.email} readOnly className="hidden" />
      <CodeInput
        ref={input}
        value={code}
        onValue={(next) => {
          setCode(next);
          if (next) clearError();
        }}
        readOnly={isLoading || done}
        error={error && !passwordError ? errorMessage(error) : undefined}
      />
      <Field id="new-password" label="Nouveau mot de passe (8 caractères au minimum)" error={passwordError}>
        <PasswordInput
          id="new-password"
          autoComplete="new-password"
          maxLength={72}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-invalid={!!passwordError}
        />
      </Field>
      <button type="submit" className="btn btn-primary w-full" disabled={!ready || isLoading || done}>
        {isLoading || done ? "Changement…" : "Changer mon mot de passe"}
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
        <button type="button" className="cursor-pointer text-blue-ink underline" onClick={() => resetStore.save(null)}>
          Changer d&apos;adresse
        </button>
      </p>
    </form>
  );
}
