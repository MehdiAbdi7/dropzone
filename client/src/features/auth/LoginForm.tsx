"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import Field from "@/components/ui/Field";
import { readStaffEmail } from "./accountMemory";
import PasswordInput from "@/components/ui/PasswordInput";
import { errorMessage } from "@/lib/errors";
import AdminCodeForm from "./AdminCodeForm";
import { useLoginMutation, type AdminChallenge } from "./authApi";
import { enterAccount } from "./enterAccount";

const schema = z.object({
  email: z.email({ error: "Email invalide" }),
  password: z.string().min(1, { error: "Votre mot de passe" }),
});
type Values = z.infer<typeof schema>;

// `onSwitch` : on part vers l'autre face de la carte (AuthFlip.tsx).
export default function LoginForm({ onSwitch }: { onSwitch: () => void }) {
  const [login, { isLoading, error }] = useLoginMutation();
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  // Rempli pour un administrateur : la carte demande alors le code reçu par email.
  const [challenge, setChallenge] = useState<AdminChallenge | null>(null);

  // Sur un appareil où un compte de travail s'est connecté, son email est prérempli et le navigateur est prié de ne pas
  // proposer de mot de passe (`new-password`). Le serveur ne connaît pas ce stockage : il rend un champ vide.
  const staffEmail = useSyncExternalStore(() => () => {}, readStaffEmail, () => "");
  useEffect(() => {
    if (staffEmail) setValue("email", staffEmail);
  }, [staffEmail, setValue]);

  async function onSubmit(values: Values) {
    try {
      const result = await login(values).unwrap();
      if ("loginId" in result) setChallenge(result);
      else enterAccount(result);
    } catch {
      // Le message de l'API s'affiche sous le formulaire.
    }
  }

  if (challenge) return <AdminCodeForm challenge={challenge} onBack={() => setChallenge(null)} />;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="card neon-deco space-y-4 p-6">
      <h1 className="text-center text-2xl">Connexion</h1>
      {/* `login-` : l'inscription, au dos de la carte, a déjà les ids « email » et « password ». */}
      <Field id="login-email" label="Email" error={errors.email?.message}>
        <input id="login-email" {...register("email")} className="input" type="email" autoComplete="email" aria-invalid={!!errors.email} />
      </Field>
      <Field id="login-password" label="Mot de passe" error={errors.password?.message}>
        <PasswordInput id="login-password" {...register("password")} autoComplete={staffEmail ? "new-password" : "current-password"} aria-invalid={!!errors.password} />
      </Field>
      <p className="-mt-2 text-right text-sm">
        <Link href="/mot-de-passe-oublie" className="text-blue-ink underline">
          Mot de passe oublié ?
        </Link>
      </p>
      {error ? (
        <p role="alert" className="field-error">
          {errorMessage(error)}
        </p>
      ) : null}
      <button type="submit" className="btn btn-primary w-full" disabled={isLoading}>
        {isLoading ? "Connexion…" : "Se connecter"}
      </button>
      <p className="text-sm text-ink-muted">
        Pas encore de compte ?{" "}
        <Link href="/inscription" scroll={false} onNavigate={onSwitch} className="text-blue-ink underline">
          Créer un compte
        </Link>
      </p>
    </form>
  );
}
