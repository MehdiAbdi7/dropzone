"use client";

import { DialogFooter } from "@/components/ui/DialogFooter";
import { useState, useId, type FormEvent } from "react";
import Field from "@/components/ui/Field";
import PasswordInput from "@/components/ui/PasswordInput";
import EditDialog from "@/features/admin/products/EditDialog";
import {
  useChangeEmailMutation,
  useChangePasswordMutation,
  useMeQuery,
  useUpdateMeMutation,
} from "@/features/auth/authApi";
import { errorMessage } from "@/lib/errors";
import type { User } from "@/types/api";
import { emailProblem, passwordProblem } from "./accountForm";

// Mon compte du back-office (15/11) : le nom et le téléphone, l'email de connexion et le mot de passe. L'email et le
// mot de passe demandent TOUJOURS le mot de passe actuel : quelqu'un qui tombe sur une session ouverte ne peut pas
// prendre le compte. Seul l'administrateur change le sien : celui du personnel passe par lui (page Comptes). L'adresse postale se change sur la page « Mon compte » du site.
export default function AccountSettings() {
  const { data: me, isError } = useMeQuery();
  if (isError) return <p role="alert">Le compte ne répond pas.</p>;
  if (!me) return <p className="text-ink-muted">Chargement…</p>;
  return <AccountButtons me={me} />;
}

// Des boutons et leurs fenêtres (refonte du 18/11) : la page tient sur un écran.
function AccountButtons({ me }: { me: User }) {
  const [open, setOpen] = useState<"profile" | "email" | "password" | null>(null);
  const close = () => setOpen(null);
  const items = [
    { key: "profile" as const, title: "Mes informations", text: `${`${me.firstName} ${me.lastName}`.trim()} · ${me.phone ?? "pas de téléphone"}` },
    { key: "email" as const, title: "Email de connexion", text: me.email },
    ...(me.role === "admin" ? [{ key: "password" as const, title: "Mot de passe", text: "Demande le mot de passe actuel" }] : []),
  ];
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setOpen(item.key)}
            className="card space-y-1 p-4 text-left transition-[border-color] hover:border-blue-ink"
          >
            <span className="admin-title block font-display font-bold">{item.title}</span>
            <span className="block truncate text-sm text-ink-muted">{item.text}</span>
          </button>
        ))}
      </div>
      <EditDialog open={open === "profile"} title="Mes informations" size="sm" onClose={close}>
        <ProfileForm me={me} />
      </EditDialog>
      <EditDialog open={open === "email"} title="Email de connexion" size="sm" onClose={close}>
        <EmailForm me={me} />
      </EditDialog>
      {me.role === "admin" ? (
        <EditDialog open={open === "password"} title="Mot de passe" size="sm" onClose={close}>
          <PasswordForm />
        </EditDialog>
      ) : (
        <p className="text-sm text-ink-muted">Pour changer votre mot de passe, demandez à l&apos;administrateur.</p>
      )}
    </div>
  );
}

// Un téléphone algérien : 10 chiffres commençant par 0 (comme l'API).
const isPhone = (value: string) => /^0[2-7]\d{8}$/.test(value.replace(/[\s.-]/g, ""));

function ProfileForm({ me }: { me: User }) {
  const formId = useId();
  // Un seul champ pour le nom (11/12) : prénom et nom d'avant y sont réunis, et se rangent dans `firstName`.
  const [values, setValues] = useState({ name: `${me.firstName} ${me.lastName}`.trim(), phone: me.phone });
  const [save, { isLoading, error, isSuccess }] = useUpdateMeMutation();
  const phone = values.phone.trim();
  // Le téléphone est facultatif pour le personnel, comme à la création du compte.
  const problem = phone && !isPhone(phone) ? "Le téléphone : 10 chiffres, par exemple 0555 12 34 56." : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!problem) void save({ firstName: values.name.trim(), lastName: "", ...(phone ? { phone } : {}) });
  }

  return (
    <form id={formId} onSubmit={submit} className="space-y-4" aria-label="Mes informations">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="account-name" label="Nom (facultatif)">
          <input id="account-name" className="input" autoComplete="name" maxLength={80} value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} />
        </Field>
        <Field id="account-phone" label="Téléphone">
          <input id="account-phone" className="input" inputMode="tel" autoComplete="tel" value={values.phone} onChange={(event) => setValues({ ...values, phone: event.target.value })} />
        </Field>
      </div>
      <DialogFooter>
        {problem ? <p className="w-full text-sm text-ink-muted">{problem}</p> : null}
        {error ? <p role="alert" className="field-error w-full">{errorMessage(error)}</p> : null}
        {isSuccess ? <p role="status" className="w-full text-sm font-semibold">Informations enregistrées.</p> : null}
        <button type="submit" form={formId} className="btn btn-primary" disabled={isLoading || problem !== null}>
          Enregistrer
        </button>
      </DialogFooter>
    </form>
  );
}

function EmailForm({ me }: { me: User }) {
  const formId = useId();
  const [email, setEmail] = useState("");
  const [current, setCurrent] = useState("");
  const [change, { isLoading, error, isSuccess }] = useChangeEmailMutation();
  const problem = emailProblem({ current, email, currentEmail: me.email });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (problem) return;
    try {
      await change({ currentPassword: current, email: email.trim() }).unwrap();
      setEmail("");
      setCurrent("");
    } catch {
      // L'erreur RTK Query est affichée sous les champs ; rien n'est effacé.
    }
  }

  return (
    <form id={formId} onSubmit={submit} className="space-y-4" aria-label="Email de connexion">
      <p className="text-sm text-ink-muted">
        Actuellement : <strong>{me.email}</strong>. Vous vous connecterez avec le nouvel email.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="account-email" label="Nouvel email">
          <input id="account-email" className="input" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        </Field>
        <Field id="account-email-password" label="Mot de passe actuel">
          <PasswordInput id="account-email-password" autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} />
        </Field>
      </div>
      <DialogFooter>
        {problem && (email !== "" || current !== "") ? <p className="w-full text-sm text-ink-muted">{problem}</p> : null}
        {error ? <p role="alert" className="field-error w-full">{errorMessage(error)}</p> : null}
        {isSuccess ? <p role="status" className="w-full text-sm font-semibold">Email changé. Connectez-vous avec le nouvel email la prochaine fois.</p> : null}
        <button type="submit" form={formId} className="btn btn-primary" disabled={isLoading || problem !== null}>
          Changer l&apos;email
        </button>
      </DialogFooter>
    </form>
  );
}

function PasswordForm() {
  const formId = useId();
  const [values, setValues] = useState({ current: "", next: "", confirm: "" });
  const [change, { isLoading, error, isSuccess }] = useChangePasswordMutation();
  const problem = passwordProblem(values);
  const touched = values.current !== "" || values.next !== "" || values.confirm !== "";

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (problem) return;
    try {
      await change({ currentPassword: values.current, newPassword: values.next }).unwrap();
      setValues({ current: "", next: "", confirm: "" });
    } catch {
      // L'erreur RTK Query est affichée sous les champs ; rien n'est effacé.
    }
  }

  return (
    <form id={formId} onSubmit={submit} className="space-y-4" aria-label="Mot de passe">
      <p className="text-sm text-ink-muted">8 caractères au minimum. Les autres appareils déjà connectés le restent jusqu&apos;à l&apos;expiration de leur session.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="account-current" label="Mot de passe actuel">
          <PasswordInput id="account-current" autoComplete="current-password" value={values.current} onChange={(event) => setValues({ ...values, current: event.target.value })} />
        </Field>
        <div className="hidden sm:block" aria-hidden="true" />
        <Field id="account-new" label="Nouveau mot de passe">
          <PasswordInput id="account-new" autoComplete="new-password" value={values.next} onChange={(event) => setValues({ ...values, next: event.target.value })} />
        </Field>
        <Field id="account-confirm" label="Nouveau mot de passe, encore une fois">
          <PasswordInput id="account-confirm" autoComplete="new-password" value={values.confirm} onChange={(event) => setValues({ ...values, confirm: event.target.value })} />
        </Field>
      </div>
      <DialogFooter>
        {problem && touched ? <p className="w-full text-sm text-ink-muted">{problem}</p> : null}
        {error ? <p role="alert" className="field-error w-full">{errorMessage(error)}</p> : null}
        {isSuccess ? <p role="status" className="w-full text-sm font-semibold">Mot de passe changé.</p> : null}
        <button type="submit" form={formId} className="btn btn-primary" disabled={isLoading || problem !== null}>
          Changer le mot de passe
        </button>
      </DialogFooter>
    </form>
  );
}
