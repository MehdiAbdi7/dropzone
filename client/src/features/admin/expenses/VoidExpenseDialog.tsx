"use client";

import { useState } from "react";
import { useVoidExpenseMutation, type Expense } from "@/features/admin/api/expensesApi";
import { Cost } from "@/features/admin/costs/CostGuard";
import { PROFIT_KEY } from "@/features/admin/history/HistoryKpis";
import EditDialog from "@/features/admin/products/EditDialog";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";

// Annuler une dépense : jamais de suppression. La ligne reste dans la liste, barrée, avec le motif, qui l'a annulée et
// quand : le patron peut toujours retrouver ce qui s'est passé. Une dépense annulée n'est plus comptée nulle part.
export default function VoidExpenseDialog({ expense, onClose }: { expense: Expense; onClose: () => void }) {
  const [voidExpense, { isLoading }] = useVoidExpenseMutation();
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  async function submit() {
    if (!reason.trim()) return setProblem("Dis pourquoi : « saisie en double », « erreur de montant »…");
    try {
      await voidExpense({ id: expense.id, reason: reason.trim() }).unwrap();
      onClose();
    } catch (failure) {
      setProblem(errorMessage(failure));
    }
  }

  return (
    <EditDialog open title="Annuler la dépense" size="sm" onClose={onClose} closeLabel="Garder la dépense">
      <div className="space-y-3">
        <p className="text-sm">
          « {expense.description} » ({expense.categoryName},{" "}
          <Cost label="Montant" id={PROFIT_KEY}>
            {formatPrice(expense.amount)}
          </Cost>
          ) ne sera plus comptée. Elle reste visible, barrée, avec ton motif.
        </p>
        <label className="block">
          <span className="label">Motif</span>
          <input className="input" maxLength={200} autoComplete="off" value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>
        {problem ? (
          <p role="alert" className="field-error">
            {problem}
          </p>
        ) : null}
        <button type="button" className="btn btn-danger w-full" disabled={isLoading} onClick={submit}>
          Annuler cette dépense
        </button>
      </div>
    </EditDialog>
  );
}
