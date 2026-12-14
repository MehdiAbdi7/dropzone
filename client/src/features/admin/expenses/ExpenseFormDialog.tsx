"use client";

import { useState } from "react";
import Field from "@/components/ui/Field";
import { useCreateExpenseMutation, useUpdateExpenseMutation, type Expense, type ExpenseCategory } from "@/features/admin/api/expensesApi";
import { CostInput } from "@/features/admin/costs/CostGuard";
import { PROFIT_KEY } from "@/features/admin/history/HistoryKpis";
import EditDialog from "@/features/admin/products/EditDialog";
import { errorMessage } from "@/lib/errors";
import { discardDraft, useDraft } from "@/lib/useStoredState";
import { fullDate } from "@/features/admin/history/historySheet";
import { parseAmount } from "./expensesView";

// La fenêtre où le patron saisit une dépense (catégorie, description, date, montant, note) ou en corrige une. Elle n'existe
// que pendant qu'elle est ouverte (la page la monte à l'ouverture) : chaque ouverture repart d'un formulaire neuf.
// Le montant passe par le code des prix d'achat (CostInput, clé de l'Historique) : un client qui regarde l'écran ne le voit pas.
export default function ExpenseFormDialog({
  expense,
  categories,
  today,
  defaultDate,
  onClose,
}: {
  // La dépense à corriger ; absente : une nouvelle dépense.
  expense?: Expense;
  categories: ExpenseCategory[];
  today: string;
  defaultDate: string;
  onClose: () => void;
}) {
  const [create, createState] = useCreateExpenseMutation();
  const [update, updateState] = useUpdateExpenseMutation();
  // Les catégories archivées ne se proposent plus, sauf celle de la dépense qu'on corrige (elle doit rester choisie).
  const choices = categories.filter((category) => category.archivedAt === null || category.id === expense?.categoryId);
  // Une nouvelle dépense à moitié saisie se retrouve (10/12) ; une correction repart de la dépense.
  const [fields, setFields] = useDraft(expense ? null : "depense", {
    categoryId: String(expense?.categoryId ?? ""),
    description: expense?.description ?? "",
    date: expense?.spentOn ?? "",
    amount: expense ? String(expense.amount) : "",
    note: expense?.note ?? "",
  });
  const patch = (next: Partial<typeof fields>) => setFields((current) => ({ ...current, ...next }));
  const { description, amount, note } = fields;
  // Rien de choisi : la première catégorie et la date proposée par la page.
  const categoryId = fields.categoryId || String(choices[0]?.id ?? "");
  const date = fields.date || defaultDate;
  const [problem, setProblem] = useState<string | null>(null);

  async function submit() {
    const value = parseAmount(amount);
    if (!categoryId) return setProblem("Choisis une catégorie (crée-en une dans « Catégories »).");
    if (!description.trim()) return setProblem("Écris ce que c'est : « Facture d'électricité », « 5 PC portables »…");
    if (value === null) return setProblem("Un montant en dinars, supérieur à 0.");
    if (!date || date > today) return setProblem("Une date qui n'est pas dans le futur.");
    setProblem(null);
    const body = { categoryId: Number(categoryId), description: description.trim(), amount: value, spentOn: date, note: note.trim() || null };
    try {
      await (expense ? update({ id: expense.id, ...body }).unwrap() : create(body).unwrap());
      if (!expense) discardDraft("depense");
      onClose();
    } catch (failure) {
      setProblem(errorMessage(failure));
    }
  }

  return (
    <EditDialog open title={expense ? "Corriger la dépense" : "Nouvelle dépense"} size="sm" onClose={onClose} closeLabel="Annuler">
      <div className="space-y-3">
        <Field id="expense-category" label="Catégorie">
          <select id="expense-category" className="input" value={categoryId} onChange={(event) => patch({ categoryId: event.target.value })}>
            {choices.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
                {category.isGoods ? " (achat de marchandise)" : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field id="expense-description" label="Description">
          <input id="expense-description" className="input" maxLength={120} autoComplete="off" placeholder="Facture d'électricité, achat 5 PC…" value={description} onChange={(event) => patch({ description: event.target.value })} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="expense-date" label="Date">
            <input id="expense-date" type="date" className="input" max={today} value={date} onChange={(event) => patch({ date: event.target.value })} />
          </Field>
          <Field id="expense-amount" label="Montant (DA)">
            <CostInput id="expense-amount" revealKey={PROFIT_KEY} value={amount} onChange={(next) => patch({ amount: next })} />
          </Field>
        </div>
        <Field id="expense-note" label="Note (facultatif)">
          <textarea id="expense-note" className="input" rows={2} maxLength={500} value={note} onChange={(event) => patch({ note: event.target.value })} />
        </Field>
        {expense?.chargePeriod ? <p className="text-xs text-ink-muted">Charge fixe, échéance du {fullDate(expense.chargePeriod)} : la corriger la laisse payée.</p> : null}
        {!expense && (description || amount || note) ? (
          <button type="button" className="btn btn-secondary btn-small" onClick={() => discardDraft("depense")}>
            Tout effacer
          </button>
        ) : null}
        {problem ? (
          <p role="alert" className="field-error">
            {problem}
          </p>
        ) : null}
        <button type="button" className="btn btn-primary w-full" disabled={createState.isLoading || updateState.isLoading} onClick={submit}>
          {expense ? "Enregistrer la correction" : "Enregistrer la dépense"}
        </button>
      </div>
    </EditDialog>
  );
}
