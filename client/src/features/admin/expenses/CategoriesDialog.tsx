"use client";

import { useState } from "react";
import {
  useCreateExpenseCategoryMutation,
  useDeleteExpenseCategoryMutation,
  useExpenseCategoriesQuery,
  useUpdateExpenseCategoryMutation,
  type ExpenseCategory,
} from "@/features/admin/api/expensesApi";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { Cost, CostInput } from "@/features/admin/costs/CostGuard";
import { PROFIT_KEY } from "@/features/admin/history/HistoryKpis";
import EditDialog from "@/features/admin/products/EditDialog";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import { fixedBody, rhythmLabel, type CategoryKind, type FixedFields } from "./expensesView";

// Les trois sortes de catégories que le patron nomme comme il veut :
//  - une charge ordinaire (électricité, entretien) : on y ajoute des dépenses à la main ;
//  - une charge fixe (loyer, salaire), tous les N mois ou ans à partir d'une date : elle se paie à chaque échéance, et le
//    bénéfice la répartit sur les mois qu'elle couvre ;
//  - un achat de marchandise (PC, smartphones, pièces) : compté à part, il ne diminue pas le bénéfice net.
const KIND_LABELS: Record<CategoryKind, string> = {
  ordinary: "Charge ordinaire",
  fixed: "Charge fixe (loyer, salaire…)",
  goods: "Achat de marchandise",
};
const KINDS = Object.keys(KIND_LABELS) as CategoryKind[];
const kindOf = (category: ExpenseCategory): CategoryKind => (category.isGoods ? "goods" : category.fixedPeriod ? "fixed" : "ordinary");
const fieldsOf = (category?: ExpenseCategory): FixedFields => ({
  amount: category?.fixedAmount ? String(category.fixedAmount) : "",
  every: String(category?.fixedEvery ?? 1),
  unit: category?.fixedPeriod ?? "month",
  start: category?.fixedStart ?? "",
});

// Les trois réglages d'une charge fixe, les mêmes à la création et à la modification.
function FixedInputs({ fields, onChange }: { fields: FixedFields; onChange: (next: FixedFields) => void }) {
  const patch = (next: Partial<FixedFields>) => onChange({ ...fields, ...next });
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <div>
        <span className="label">Montant habituel (DA)</span>
        <CostInput revealKey={PROFIT_KEY} value={fields.amount} onChange={(amount) => patch({ amount })} />
      </div>
      <div>
        <span className="label">Tous les</span>
        <div className="flex gap-2">
          <input className="input w-20" aria-label="Nombre de mois ou d'ans" inputMode="numeric" maxLength={3} value={fields.every} onChange={(event) => patch({ every: event.target.value })} />
          <select className="input" aria-label="Mois ou ans" value={fields.unit} onChange={(event) => patch({ unit: event.target.value as FixedFields["unit"] })}>
            <option value="month">mois</option>
            <option value="year">ans</option>
          </select>
        </div>
      </div>
      <label className="sm:col-span-2">
        <span className="label">Première échéance</span>
        <input type="date" className="input" value={fields.start} onChange={(event) => patch({ start: event.target.value })} />
      </label>
    </div>
  );
}

export default function CategoriesDialog({ onClose }: { onClose: () => void }) {
  const { data: categories = [], error } = useExpenseCategoriesQuery();
  const active = categories.filter((category) => category.archivedAt === null);
  const archived = categories.filter((category) => category.archivedAt !== null);

  return (
    <EditDialog open title="Catégories de dépenses" size="md" onClose={onClose}>
      <div className="space-y-4">
        <AddCategory />
        {error ? (
          <p role="alert" className="field-error">
            {errorMessage(error)}
          </p>
        ) : null}
        {active.length === 0 ? <p className="text-ink-muted">Aucune catégorie : crée « Loyer », « Électricité », « Achat PC »…</p> : null}
        <ul className="divide-y divide-line rounded-lg border border-line">
          {active.map((category) => (
            <CategoryRow key={category.id} category={category} />
          ))}
        </ul>
        {archived.length > 0 ? (
          <details>
            <summary className="cursor-pointer text-sm font-semibold text-ink-muted">Archivées ({archived.length})</summary>
            <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
              {archived.map((category) => (
                <CategoryRow key={category.id} category={category} />
              ))}
            </ul>
          </details>
        ) : null}
      </div>
    </EditDialog>
  );
}

function AddCategory() {
  const [create, { isLoading }] = useCreateExpenseCategoryMutation();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<CategoryKind>("ordinary");
  const [fields, setFields] = useState(() => fieldsOf());
  const [problem, setProblem] = useState<string | null>(null);

  async function submit() {
    if (!name.trim()) return setProblem("Donne un nom à la catégorie.");
    const body = fixedBody(kind, fields);
    if (typeof body === "string") return setProblem(body);
    try {
      await create({ name: name.trim(), ...body }).unwrap();
      setName("");
      setFields(fieldsOf());
      setProblem(null);
    } catch (failure) {
      setProblem(errorMessage(failure));
    }
  }

  return (
    <div className="card space-y-3 p-3">
      <p className="text-sm font-semibold">Nouvelle catégorie</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <input className="input" aria-label="Nom de la catégorie" maxLength={60} autoComplete="off" placeholder="Loyer, Électricité, Achat PC…" value={name} onChange={(event) => setName(event.target.value)} />
        <select className="input" aria-label="Sorte de catégorie" value={kind} onChange={(event) => setKind(event.target.value as CategoryKind)}>
          {KINDS.map((key) => (
            <option key={key} value={key}>
              {KIND_LABELS[key]}
            </option>
          ))}
        </select>
      </div>
      {kind === "fixed" ? <FixedInputs fields={fields} onChange={setFields} /> : null}
      {kind === "goods" ? <p className="text-xs text-ink-muted">Compté à part : ne diminue pas le bénéfice net, car le prix d&apos;achat des produits vendus y est déjà retranché.</p> : null}
      {problem ? (
        <p role="alert" className="field-error">
          {problem}
        </p>
      ) : null}
      <button type="button" className="btn btn-primary btn-small" disabled={isLoading} onClick={submit}>
        Ajouter
      </button>
    </div>
  );
}

function CategoryRow({ category }: { category: ExpenseCategory }) {
  const [update, { isLoading }] = useUpdateExpenseCategoryMutation();
  const [remove] = useDeleteExpenseCategoryMutation();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(category.name);
  const [kind, setKind] = useState<CategoryKind>(kindOf(category));
  const [fields, setFields] = useState(() => fieldsOf(category));
  const [problem, setProblem] = useState<string | null>(null);
  const isArchived = category.archivedAt !== null;

  async function save() {
    if (!name.trim()) return setProblem("Donne un nom à la catégorie.");
    const body = fixedBody(kind, fields);
    if (typeof body === "string") return setProblem(body);
    try {
      await update({ id: category.id, name: name.trim(), ...body }).unwrap();
      setEditing(false);
      setProblem(null);
    } catch (failure) {
      setProblem(errorMessage(failure));
    }
  }

  // Une catégorie qui a des dépenses part avec elles (13/12) : la fenêtre de confirmation dit combien. Une erreur s'affiche sous la ligne.
  async function removeForGood() {
    try {
      await remove({ id: category.id, force: category.expenseCount > 0 }).unwrap();
    } catch (failure) {
      setProblem(errorMessage(failure));
    }
  }

  async function toggleArchive() {
    try {
      await update({ id: category.id, archived: !isArchived }).unwrap();
    } catch (failure) {
      setProblem(errorMessage(failure));
    }
  }

  return (
    <li className="space-y-2 px-3 py-2.5">
      {editing ? (
        <div className="space-y-2">
          <input className="input" aria-label={`Nouveau nom de ${category.name}`} maxLength={60} value={name} onChange={(event) => setName(event.target.value)} />
          <select className="input" aria-label="Sorte de catégorie" value={kind} onChange={(event) => setKind(event.target.value as CategoryKind)}>
            {KINDS.map((key) => (
              <option key={key} value={key}>
                {KIND_LABELS[key]}
              </option>
            ))}
          </select>
          {kind === "fixed" ? <FixedInputs fields={fields} onChange={setFields} /> : null}
          <div className="flex gap-2">
            <button type="button" className="btn btn-primary btn-small" disabled={isLoading} onClick={save}>
              Enregistrer
            </button>
            <button type="button" className="btn btn-secondary btn-small" onClick={() => setEditing(false)}>
              Annuler
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <div className="min-w-0 flex-1 basis-48">
            <p className="truncate font-semibold">{category.name}</p>
            <p className="text-xs text-ink-muted">
              {category.fixedPeriod && category.fixedEvery ? `Charge fixe ${rhythmLabel(category.fixedEvery, category.fixedPeriod)}` : KIND_LABELS[kindOf(category)]}
              {category.fixedAmount !== null ? (
                <>
                  {" · "}
                  <Cost label="Montant habituel" id={PROFIT_KEY}>
                    {formatPrice(category.fixedAmount)}
                  </Cost>
                  {" habituel"}
                </>
              ) : null}
            </p>
          </div>
          {isArchived ? null : (
            <button type="button" className="btn btn-secondary btn-small" onClick={() => setEditing(true)}>
              Modifier
            </button>
          )}
          <button type="button" className="btn btn-secondary btn-small" disabled={isLoading} onClick={toggleArchive}>
            {isArchived ? "Rétablir" : "Archiver"}
          </button>
          <ConfirmDialog
            trigger="Supprimer"
            triggerClassName="btn btn-small border-red text-red hover:bg-red-soft"
            title={`Supprimer « ${category.name} » ?`}
            confirmLabel="Supprimer"
            onConfirm={removeForGood}
          >
            {category.expenseCount > 0
              ? `La catégorie disparaît pour de bon, avec ses ${category.expenseCount} dépense${category.expenseCount > 1 ? "s" : ""} (annulées comprises). Le bénéfice de l'historique est recalculé. Ce clic ne se défait pas ; pour la garder dans les chiffres, archive-la plutôt.`
              : "La catégorie disparaît pour de bon."}
          </ConfirmDialog>
        </div>
      )}
      {problem ? (
        <p role="alert" className="field-error">
          {problem}
        </p>
      ) : null}
    </li>
  );
}
