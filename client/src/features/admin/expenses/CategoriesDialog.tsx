"use client";

import { useState } from "react";
import {
  useCreateExpenseCategoryMutation,
  useExpenseCategoriesQuery,
  useUpdateExpenseCategoryMutation,
  type ExpenseCategory,
} from "@/features/admin/api/expensesApi";
import { Cost, CostInput } from "@/features/admin/costs/CostGuard";
import { PROFIT_KEY } from "@/features/admin/history/HistoryKpis";
import EditDialog from "@/features/admin/products/EditDialog";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import { parseAmount } from "./expensesView";

// Les trois sortes de catégories que le patron nomme comme il veut :
//  - une charge ordinaire (électricité, entretien) : on y ajoute des dépenses à la main ;
//  - une charge fixe (loyer) : elle revient chaque mois avec une case à cocher, à son montant habituel ;
//  - un achat de marchandise (PC, smartphones, pièces) : compté à part, il ne diminue pas le bénéfice net.
type Kind = "ordinary" | "monthly" | "goods";
const KIND_LABELS: Record<Kind, string> = { ordinary: "Charge ordinaire", monthly: "Charge fixe chaque mois", goods: "Achat de marchandise" };
const kindOf = (category: ExpenseCategory): Kind => (category.isGoods ? "goods" : category.monthlyAmount !== null ? "monthly" : "ordinary");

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

// Le corps envoyé à l'API pour une sorte et un montant mensuel tapé.
function bodyFor(kind: Kind, amount: string): { isGoods: boolean; monthlyAmount: number | null } | string {
  if (kind === "monthly") {
    const value = parseAmount(amount);
    return value === null ? "Une charge fixe a besoin de son montant habituel (modifiable chaque mois)." : { isGoods: false, monthlyAmount: value };
  }
  return { isGoods: kind === "goods", monthlyAmount: null };
}

function AddCategory() {
  const [create, { isLoading }] = useCreateExpenseCategoryMutation();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Kind>("ordinary");
  const [amount, setAmount] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  async function submit() {
    if (!name.trim()) return setProblem("Donne un nom à la catégorie.");
    const body = bodyFor(kind, amount);
    if (typeof body === "string") return setProblem(body);
    try {
      await create({ name: name.trim(), ...body }).unwrap();
      setName("");
      setAmount("");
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
        <select className="input" aria-label="Sorte de catégorie" value={kind} onChange={(event) => setKind(event.target.value as Kind)}>
          {(Object.keys(KIND_LABELS) as Kind[]).map((key) => (
            <option key={key} value={key}>
              {KIND_LABELS[key]}
            </option>
          ))}
        </select>
      </div>
      {kind === "monthly" ? (
        <div>
          <span className="label">Montant habituel par mois (DA)</span>
          <CostInput revealKey={PROFIT_KEY} value={amount} onChange={setAmount} />
        </div>
      ) : null}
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
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(category.name);
  const [kind, setKind] = useState<Kind>(kindOf(category));
  const [amount, setAmount] = useState(category.monthlyAmount ? String(category.monthlyAmount) : "");
  const [problem, setProblem] = useState<string | null>(null);
  const isArchived = category.archivedAt !== null;

  async function save() {
    if (!name.trim()) return setProblem("Donne un nom à la catégorie.");
    const body = bodyFor(kind, amount);
    if (typeof body === "string") return setProblem(body);
    try {
      await update({ id: category.id, name: name.trim(), ...body }).unwrap();
      setEditing(false);
      setProblem(null);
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
          <select className="input" aria-label="Sorte de catégorie" value={kind} onChange={(event) => setKind(event.target.value as Kind)}>
            {(Object.keys(KIND_LABELS) as Kind[]).map((key) => (
              <option key={key} value={key}>
                {KIND_LABELS[key]}
              </option>
            ))}
          </select>
          {kind === "monthly" ? <CostInput revealKey={PROFIT_KEY} value={amount} onChange={setAmount} /> : null}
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
              {KIND_LABELS[kindOf(category)]}
              {category.monthlyAmount !== null ? (
                <>
                  {" · "}
                  <Cost label="Montant habituel" id={PROFIT_KEY}>
                    {formatPrice(category.monthlyAmount)}
                  </Cost>
                  {" par mois"}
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
