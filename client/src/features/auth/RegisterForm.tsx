"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import Field from "@/components/ui/Field";
import PasswordInput from "@/components/ui/PasswordInput";
import { errorMessage, fieldErrors } from "@/lib/errors";
import AuthTitle from "./AuthTitle";
import { useRegisterMutation } from "./authApi";
import CodeForm from "./CodeForm";
import { parsePending, resendTime, signupStore } from "./pendingCode";

const schema = z.object({
  firstName: z.string().trim().min(2, { error: "Votre prénom" }),
  lastName: z.string().trim().min(2, { error: "Votre nom" }),
  email: z.email({ error: "Email invalide" }),
  phone: z
    .string()
    .transform((value) => value.replace(/[\s.-]/g, ""))
    .pipe(z.string().regex(/^0[2-7]\d{8}$/, { error: "10 chiffres, par exemple 0555 12 34 56" })),
  password: z.string().min(8, { error: "8 caractères au minimum" }).max(72),
});
type Values = z.input<typeof schema>;

export default function RegisterForm({ onSwitch }: { onSwitch: () => void }) {
  const [registerUser, { isLoading, error }] = useRegisterMutation();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema) });
  const serverErrors = fieldErrors(error);
  // Rien côté serveur, la demande en attente côté navigateur : après un rechargement, on revient à l'écran du code.
  const pending = parsePending(useSyncExternalStore(signupStore.watch, signupStore.read, () => null));

  async function onSubmit(values: Values) {
    try {
      const input = schema.parse(values);
      const { registrationId, resendIn } = await registerUser(input).unwrap();
      signupStore.save({ requestId: registrationId, email: input.email.trim().toLowerCase(), resendAt: resendTime(resendIn) });
    } catch {
      // Affiché sous le formulaire (champ refusé, trop de demandes, email impossible à envoyer…).
    }
  }

  // Les valeurs tapées restent dans le formulaire : « Modifier mes informations » les retrouve.
  if (pending) return <CodeForm pending={pending} />;

  const fields = [
    { name: "firstName", label: "Prénom", type: "text", autoComplete: "given-name" },
    { name: "lastName", label: "Nom", type: "text", autoComplete: "family-name" },
    { name: "email", label: "Email", type: "email", autoComplete: "email" },
    { name: "phone", label: "Téléphone", type: "tel", autoComplete: "tel" },
    { name: "password", label: "Mot de passe (8 caractères au minimum)", type: "password", autoComplete: "new-password" },
  ] as const;

  return (
    <>
      <AuthTitle title="Créer un compte" text="Vos commandes rangées au même endroit." />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="card neon-deco space-y-2 p-4 sm:space-y-3 sm:p-6">
        <div className="space-y-1 text-center portrait:hidden">
          <h1 className="text-2xl">Créer un compte</h1>
          {/* Retiré sur téléphone : la carte doit tenir dans l'écran, et l'écran du code explique la suite. */}
          <p className="text-sm text-ink-muted max-sm:hidden">Vos commandes rangées au même endroit. Un code envoyé par email confirme votre adresse.</p>
        </div>
        {/* Prénom et nom côte à côte : la carte, haute, tient dans l'écran d'un ordinateur. */}
        <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:gap-x-4 sm:gap-y-3">
          {fields.map((field) => {
            const message = errors[field.name]?.message ?? serverErrors[field.name]?.[0];
            return (
              <div key={field.name} className={field.name === "firstName" || field.name === "lastName" ? undefined : "col-span-2"}>
                <Field id={field.name} label={field.label} error={message}>
                  {field.type === "password" ? (
                    <PasswordInput id={field.name} {...register(field.name)} autoComplete={field.autoComplete} aria-invalid={!!message} />
                  ) : (
                    <input
                      id={field.name}
                      {...register(field.name)}
                      className="input"
                      type={field.type}
                      autoComplete={field.autoComplete}
                      aria-invalid={!!message}
                    />
                  )}
                </Field>
              </div>
            );
          })}
        </div>
        {error ? (
          <p role="alert" className="field-error">
            {errorMessage(error)}
          </p>
        ) : null}
        <button type="submit" className="btn btn-primary w-full" disabled={isLoading}>
          {isLoading ? "Envoi du code…" : "Créer mon compte"}
        </button>
        <p className="text-sm text-ink-muted">
          Déjà un compte ?{" "}
          <Link href="/connexion" scroll={false} onNavigate={onSwitch} className="text-blue-ink underline">
            Se connecter
          </Link>
        </p>
      </form>
    </>
  );
}
