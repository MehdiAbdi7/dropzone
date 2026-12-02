"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { z } from "zod";
import Field from "@/components/ui/Field";
import PasswordInput from "@/components/ui/PasswordInput";
import { homeFor } from "@/features/admin/access";
import { errorMessage } from "@/lib/errors";
import { rememberAccount } from "./accountMemory";
import { useLoginMutation } from "./authApi";
import { safeNext } from "./safeNext";

const schema = z.object({
  email: z.email({ error: "Email invalide" }),
  password: z.string().min(1, { error: "Votre mot de passe" }),
});
type Values = z.infer<typeof schema>;

export default function LoginForm({ suite }: { suite?: string }) {
  const [login, { isLoading, error }] = useLoginMutation();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  async function onSubmit(values: Values) {
    try {
      const user = await login(values).unwrap();
      rememberAccount(user);
      // Un vrai chargement de page, pas router.push (06/11) : le routeur de Next garde en
      // mémoire la réponse de /compte reçue avant la connexion, « va sur /connexion »
      // (proxy.ts), et router.push la rejouait : on restait sur la page de connexion.
      // Le cookie vient de changer : toute l'application se recharge avec lui (le panier
      // est gardé dans localStorage, il ne se perd pas).
      // `suite` est vérifié par safeNext.ts : jamais une adresse d'un autre site.
      window.location.assign(safeNext(suite, homeFor(user.role), window.location.origin));
    } catch {
      // Le message de l'API s'affiche sous le formulaire.
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="card neon-deco max-w-md space-y-4 p-6">
      <Field id="email" label="Email" error={errors.email?.message}>
        <input id="email" {...register("email")} className="input" type="email" autoComplete="email" aria-invalid={!!errors.email} />
      </Field>
      <Field id="password" label="Mot de passe" error={errors.password?.message}>
        <PasswordInput id="password" {...register("password")} autoComplete="current-password" aria-invalid={!!errors.password} />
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
        <Link href="/inscription" className="text-blue-ink underline">
          Créer un compte
        </Link>
      </p>
    </form>
  );
}
