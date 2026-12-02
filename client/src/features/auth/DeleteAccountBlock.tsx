"use client";

import { useState, type FormEvent } from "react";
import Field from "@/components/ui/Field";
import PasswordInput from "@/components/ui/PasswordInput";
import { errorMessage } from "@/lib/errors";
import { forgetAccount } from "./accountMemory";
import { useDeleteMeMutation } from "./authApi";

// « Supprimer mon compte » (02/12), tout en bas de Mon profil. Le premier bouton ne fait qu'ouvrir l'explication et le
// champ du mot de passe : on ne supprime rien d'un seul toucher.
export default function DeleteAccountBlock({ panel }: { panel: string }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const [deleteMe, { isLoading, error, reset }] = useDeleteMeMutation();

  function close() {
    setOpen(false);
    setPassword("");
    reset();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!password || isLoading || done) return;
    try {
      await deleteMe({ password }).unwrap();
      setDone(true);
      forgetAccount();
      // Un vrai chargement de page, comme à la déconnexion : rien du compte supprimé ne reste en mémoire.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/connexion");
    } catch {
      // Le message de l'API s'affiche sous le champ.
    }
  }

  return (
    <section className={`${panel} space-y-3 p-5 sm:p-6`} aria-labelledby="delete-account">
      <h2 id="delete-account" className="text-lg">
        Supprimer mon compte
      </h2>
      {!open ? (
        <>
          <p className="text-sm text-ink-muted">Votre compte sera effacé. Cette action ne se défait pas.</p>
          <button type="button" className="btn btn-danger w-full sm:w-auto" onClick={() => setOpen(true)}>
            Supprimer mon compte
          </button>
        </>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-3">
          <p className="text-sm text-ink-muted">
            Votre profil et votre accès sont effacés. Vos commandes déjà passées restent au magasin, avec le nom, le téléphone et
            l&apos;adresse saisis. Une commande en cours se suit toujours sur la page Suivi, avec son numéro et votre téléphone.
          </p>
          <div className="sm:max-w-xs">
            <Field id="delete-password" label="Votre mot de passe, pour confirmer" error={error ? errorMessage(error) : undefined}>
              <PasswordInput
                id="delete-password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={!!error}
              />
            </Field>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="submit" className="btn btn-danger w-full sm:w-auto" disabled={!password || isLoading || done}>
              {isLoading || done ? "Suppression…" : "Supprimer définitivement"}
            </button>
            <button type="button" className="btn btn-secondary w-full sm:w-auto" onClick={close} disabled={isLoading || done}>
              Garder mon compte
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
