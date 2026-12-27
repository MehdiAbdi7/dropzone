"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRightIcon } from "@/components/ui/icons";
import { useDeleteAccountMutation, useResetAccountPasswordMutation, useUpdateAccountMutation, type Account } from "@/features/admin/api/accountsApi";
import PasswordResetBox from "@/features/admin/customers/PasswordResetBox";
import { errorMessage } from "@/lib/errors";
import { ACCOUNT_HREF } from "@/features/admin/navConfig";
import EditDialog from "@/features/admin/products/EditDialog";
import { ROLE_HINTS, ROLE_LABELS, roleChoices } from "./accountRules";
import IdentityForm from "./IdentityForm";

// Un compte du personnel : une tuile (son nom, son rôle, son état) qui ouvre ce que l'admin peut en faire (23/12). Les protections de l'API (on
// ne se retire pas ses propres droits, on ne devient pas admin par un changement de rôle) se retrouvent ici
// en ne proposant tout simplement pas ces gestes ; si l'API refuse quand même, son message s'affiche.
export default function AccountRow({ account, selfId }: { account: Account; selfId: number | undefined }) {
  const [update, { isLoading, error, reset: clearError }] = useUpdateAccountMutation();
  const [resetPassword] = useResetAccountPasswordMutation();
  const [remove, { isLoading: removing, error: removeError }] = useDeleteAccountMutation();
  const [open, setOpen] = useState(false);
  const isSelf = account.id === selfId;
  // Le nom est facultatif à la création : sans lui, l'email.
  const name = `${account.firstName} ${account.lastName}`.trim() || account.email;
  // Les informations et le mot de passe d'un administrateur se changent dans « Mon compte » : l'API refuse qu'un autre le fasse.
  const isStaff = account.role !== "admin";

  function changeRole(role: string) {
    if (role === "") return;
    const warning =
      account.role === "admin"
        ? `Retirer les droits d'administrateur à ${name} ? Il ne pourra plus le redevenir : il faudrait créer un nouveau compte.`
        : null;
    if (warning && !window.confirm(warning)) return;
    clearError();
    void update({ id: account.id, role: role as "store_manager" | "order_manager" | "technician" });
  }

  const content = (
    <>
      <span className="admin-avatar" aria-hidden="true">
        {accountInitials(account)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">
          {name}
          {isSelf ? <span className="font-normal text-ink-muted"> (vous)</span> : null}
        </span>
        <span className="block truncate text-xs text-ink-muted">{account.email}</span>
        <span className="mt-1.5 flex flex-wrap gap-1.5">
          <span className="tone-pill" data-tone={account.disabled ? "muted" : "blue"}>
            {ROLE_LABELS[account.role]}
          </span>
          {account.disabled ? (
            <span className="tone-pill" data-tone="red">
              Désactivé
            </span>
          ) : null}
        </span>
      </span>
    </>
  );

  // Le sien : rien à changer ici, tout est dans « Mon compte ».
  if (isSelf) {
    return (
      <Link href={ACCOUNT_HREF} className="card setting-tile">
        {content}
        <ArrowRightIcon size={18} className="shrink-0 text-ink-muted" />
      </Link>
    );
  }

  return (
    <>
      <button type="button" className="card setting-tile" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {content}
        <ArrowRightIcon size={18} className="shrink-0 text-ink-muted" />
      </button>
      <EditDialog open={open} title={name} size="sm" onClose={() => setOpen(false)}>
        <div className="space-y-5">
          {isStaff ? (
            <IdentityForm account={account} onSubmit={(identity) => update({ id: account.id, ...identity }).unwrap()} busy={isLoading} />
          ) : (
            <p className="text-sm break-words text-ink-muted">{[account.email, account.phone].filter(Boolean).join(" · ")}</p>
          )}

          <section className="space-y-2 border-t border-line pt-4" aria-label="Rôle">
            <h3 className="text-sm">Son rôle : {ROLE_LABELS[account.role]}</h3>
            <p className="text-sm text-ink-muted">{ROLE_HINTS[account.role]}</p>
            <select className="admin-select w-full" aria-label={`Changer le rôle de ${name}`} value="" disabled={isLoading} onChange={(event) => changeRole(event.target.value)}>
              <option value="">Changer le rôle…</option>
              {roleChoices(account.role).map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]}
                </option>
              ))}
            </select>
          </section>

          {isStaff ? (
            <section className="space-y-2 border-t border-line pt-4" aria-label="Mot de passe">
              <h3 className="text-sm">Nouveau mot de passe</h3>
              <PasswordResetBox name={name} onSubmit={(newPassword) => resetPassword({ id: account.id, newPassword }).unwrap()} />
            </section>
          ) : null}

          <section className="space-y-2 border-t border-line pt-4" aria-label="Accès">
            <h3 className="text-sm">{account.disabled ? "Ce compte est désactivé" : "Couper son accès"}</h3>
            <p className="text-sm text-ink-muted">
              {account.disabled ? "Il ne peut plus se connecter. Vous pouvez lui rendre son accès." : "Il ne pourra plus se connecter. Rien n'est effacé, et c'est réversible."}
            </p>
            <button
              type="button"
              className={`btn btn-small ${account.disabled ? "btn-secondary" : "btn-danger"}`}
              disabled={isLoading}
              onClick={() => {
                clearError();
                void update({ id: account.id, disabled: !account.disabled });
              }}
            >
              {account.disabled ? "Réactiver" : "Désactiver"}
            </button>
          </section>
          <section className="space-y-2 border-t border-line pt-4" aria-label="Suppression">
            <h3 className="text-sm">Supprimer le compte</h3>
            <p className="text-sm text-ink-muted">Définitif. Son nom reste sur ses ventes, et son email redevient libre.</p>
            <button
              type="button"
              className="btn btn-small btn-danger"
              disabled={removing}
              onClick={() => {
                if (window.confirm(`Supprimer le compte de ${name} ? La suppression ne se défait pas.`)) void remove(account.id);
              }}
            >
              Supprimer
            </button>
          </section>
          {error || removeError ? (
            <p role="alert" className="field-error">
              {errorMessage(error ?? removeError)}
            </p>
          ) : null}
        </div>
      </EditDialog>
    </>
  );
}

const accountInitials = ({ firstName, lastName, email }: Account) => (`${firstName.charAt(0)}${lastName.charAt(0)}` || email.charAt(0)).toUpperCase();
