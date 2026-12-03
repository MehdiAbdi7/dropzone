"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import Field from "@/components/ui/Field";
import { errorMessage } from "@/lib/errors";
import { useForgotPasswordMutation } from "./authApi";
import { parsePending, resendTime, resetStore } from "./pendingCode";
import ResetPasswordForm from "./ResetPasswordForm";

const schema = z.object({ email: z.string().trim().pipe(z.email({ error: "Email invalide" })) });

// Mot de passe oublié (02/12) : l'email, puis sur un seul écran le code reçu et le nouveau mot de passe. Une adresse
// sans compte est signalée tout de suite : le message de l'API s'affiche sous le champ.
export default function ForgotPasswordFlow() {
  const [forgot, { isLoading, error }] = useForgotPasswordMutation();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.input<typeof schema>>({ resolver: zodResolver(schema) });
  // Rien côté serveur, la demande en attente côté navigateur : un rechargement ramène à l'écran du code.
  const pending = parsePending(useSyncExternalStore(resetStore.watch, resetStore.read, () => null));

  async function onSubmit(values: z.input<typeof schema>) {
    try {
      const { email } = schema.parse(values);
      const { resetId, resendIn } = await forgot({ email }).unwrap();
      resetStore.save({ requestId: resetId, email: email.toLowerCase(), resendAt: resendTime(resendIn) });
    } catch {
      // Affiché sous le formulaire (trop de demandes, email impossible à envoyer…).
    }
  }

  if (pending) return <ResetPasswordForm pending={pending} />;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="card neon-deco w-full max-w-md space-y-4 p-6">
      <Field id="email" label="Email de votre compte" error={errors.email?.message}>
        <input id="email" {...register("email")} className="input" type="email" autoComplete="email" aria-invalid={!!errors.email} />
      </Field>
      {error ? (
        <p role="alert" className="field-error">
          {errorMessage(error)}
        </p>
      ) : null}
      <button type="submit" className="btn btn-primary w-full" disabled={isLoading}>
        {isLoading ? "Envoi du code…" : "Recevoir un code"}
      </button>
      <p className="text-sm text-ink-muted">
        Il vous revient ?{" "}
        <Link href="/connexion" className="text-blue-ink underline">
          Se connecter
        </Link>
        {" · "}
        <Link href="/inscription" className="text-blue-ink underline">
          Créer un compte
        </Link>
      </p>
    </form>
  );
}
