"use client";

import { useId, useState, type FormEvent } from "react";
import { DialogFooter } from "@/components/ui/DialogFooter";
import { PlusIcon } from "@/components/ui/icons";
import { HeadButton, PageActions } from "@/features/admin/PageSlots";
import EditDialog from "@/features/admin/products/EditDialog";
import { useCreateAccountMutation } from "@/features/admin/api/accountsApi";
import { generatePassword } from "@/features/admin/customers/resetPassword";
import { errorMessage } from "@/lib/errors";
import { NEW_ROLES, ROLE_HINTS, ROLE_LABELS, validateAccount, type AccountInput } from "./accountRules";

const EMPTY: AccountInput = { firstName: "", lastName: "", email: "", phone: "", role: "store_manager", password: "" };

// Créer un compte du personnel (lot 7). L'admin choisit le rôle et un mot de passe provisoire (ou le fait
// proposer) et le donne à la personne. Lui seul peut le changer ensuite. Le mot de passe est en clair :
// il faut pouvoir le lire à la personne ; après la création il reste affiché une fois, puis disparaît.
export default function AccountForm() {
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<AccountInput>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof AccountInput, string>>>({});
  const [created, setCreated] = useState<{ email: string; password: string; role: string } | null>(null);
  const [create, { isLoading, error, reset: clearError }] = useCreateAccountMutation();

  const set = (field: keyof AccountInput, value: string) => setValues((current) => ({ ...current, [field]: value }));

  function close() {
    setOpen(false);
    setValues(EMPTY);
    setErrors({});
    setCreated(null);
    clearError();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const check = validateAccount(values);
    if (!check.ok) {
      setErrors(check.errors);
      return;
    }
    setErrors({});
    try {
      await create(check.value).unwrap();
      setCreated({ email: check.value.email, password: check.value.password, role: ROLE_LABELS[check.value.role] });
      setValues(EMPTY);
    } catch {
      // L'erreur RTK Query est affichée sous le formulaire ; rien n'est effacé.
    }
  }

  // Le formulaire est dans une fenêtre (refonte du 18/11) : la page ne montre que le bouton.
  const body = created ? (
    <div role="status" className="space-y-3">
      <p>Donnez ces identifiants à la personne ({created.role}) :</p>
      <p className="space-y-1 rounded-xl bg-surface-2 p-4 font-mono text-base break-all select-all">
        <span className="block">Email : {created.email}</span>
        <span className="block">Mot de passe : {created.password}</span>
      </p>
      <p className="text-sm text-ink-muted">Notez-le maintenant : il ne sera plus affiché. Vous seul pourrez le changer ensuite, depuis cette page.</p>
      <DialogFooter>
        <button type="button" className="btn btn-primary" onClick={close}>
          C&apos;est noté
        </button>
      </DialogFooter>
    </div>
  ) : (
    <form id={formId} onSubmit={submit} noValidate className="space-y-4" aria-label="Nouveau compte">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold sm:col-span-2">
          <span className="label">Nom (facultatif)</span>
          <input className="input" maxLength={80} value={values.firstName} onChange={(event) => set("firstName", event.target.value)} />
        </label>
        <label className="block text-sm font-semibold">
          <span className="label">Email de connexion</span>
          <input className="input" type="email" autoComplete="off" value={values.email} onChange={(event) => set("email", event.target.value)} aria-invalid={!!errors.email} />
          {errors.email ? <span className="field-error">{errors.email}</span> : null}
        </label>
        <label className="block text-sm font-semibold">
          <span className="label">Téléphone (facultatif)</span>
          <input className="input" type="tel" value={values.phone} onChange={(event) => set("phone", event.target.value)} aria-invalid={!!errors.phone} />
          {errors.phone ? <span className="field-error">{errors.phone}</span> : null}
        </label>
        <fieldset className="sm:col-span-2">
          <legend className="label">Rôle</legend>
          <div className="segmented">
            {NEW_ROLES.map((role) => (
              <button key={role} type="button" aria-pressed={values.role === role} onClick={() => set("role", role)}>
                {ROLE_LABELS[role]}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-sm text-ink-muted">{ROLE_HINTS[values.role]}</p>
        </fieldset>
        <div className="sm:col-span-2">
          <label className="label" htmlFor={`${formId}-password`}>
            Mot de passe
          </label>
          <div className="flex gap-2">
            <input
              id={`${formId}-password`}
              className="input min-w-0 flex-1"
              autoComplete="off"
              value={values.password}
              onChange={(event) => set("password", event.target.value)}
              aria-invalid={!!errors.password}
            />
            <button type="button" className="btn btn-secondary shrink-0" onClick={() => set("password", generatePassword())}>
              Proposer
            </button>
          </div>
          {errors.password ? <span className="field-error">{errors.password}</span> : null}
        </div>
      </div>
      <DialogFooter>
        {error ? (
          <p role="alert" className="field-error w-full">
            {errorMessage(error)}
          </p>
        ) : null}
        <button type="submit" form={formId} className="btn btn-primary" disabled={isLoading}>
          {isLoading ? "Création…" : "Créer le compte"}
        </button>
      </DialogFooter>
    </form>
  );

  return (
    <>
      <PageActions>
        <HeadButton primary icon={PlusIcon} label="Nouveau compte" short="Nouveau" onClick={() => setOpen(true)} />
      </PageActions>
      <EditDialog open={open} title={created ? "Compte créé" : "Nouveau compte"} size="sm" onClose={close}>
        {body}
      </EditDialog>
    </>
  );
}
