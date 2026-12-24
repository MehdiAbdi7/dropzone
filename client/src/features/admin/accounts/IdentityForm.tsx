"use client";

import { useState, type FormEvent } from "react";
import type { Account } from "@/features/admin/api/accountsApi";
import { validateIdentity, type Identity } from "./accountRules";

// Le nom, l'email et le téléphone d'un compte, corrigés par le Gérant (24/12). Le back-office n'a qu'un champ « Nom ».
export default function IdentityForm({ account, busy, onSubmit }: { account: Account; busy: boolean; onSubmit: (identity: Identity) => Promise<unknown> }) {
  const [name, setName] = useState(`${account.firstName} ${account.lastName}`.trim());
  const [email, setEmail] = useState(account.email);
  const [phone, setPhone] = useState(account.phone);
  const [errors, setErrors] = useState<Partial<Record<keyof Identity, string>>>({});
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    const check = validateIdentity({ firstName: name, lastName: "", email, phone });
    setErrors(check.ok ? {} : check.errors);
    if (!check.ok) return;
    try {
      await onSubmit(check.value);
      setSaved(true);
    } catch {
      // Le message de l'API s'affiche en bas de la fenêtre.
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3" aria-label="Informations">
      <label className="block text-sm font-semibold">
        <span className="label">Nom</span>
        <input className="input" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <label className="block text-sm font-semibold">
        <span className="label">Email de connexion</span>
        <input className="input" type="email" autoComplete="off" value={email} onChange={(event) => setEmail(event.target.value)} aria-invalid={!!errors.email} />
        {errors.email ? <span className="field-error">{errors.email}</span> : null}
      </label>
      <label className="block text-sm font-semibold">
        <span className="label">Téléphone (facultatif)</span>
        <input className="input" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} aria-invalid={!!errors.phone} />
        {errors.phone ? <span className="field-error">{errors.phone}</span> : null}
      </label>
      <button type="submit" className="btn btn-small btn-primary" disabled={busy}>
        Enregistrer
      </button>
      {saved ? (
        <span role="status" className="ml-2 text-sm text-ink-muted">
          Enregistré
        </span>
      ) : null}
    </form>
  );
}
