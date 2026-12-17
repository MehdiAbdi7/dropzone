"use client";

import { formatPrice } from "@/lib/format";
import { budgetLabel, overBudget } from "./budget";
import { setBudget, useBudget } from "./useBudget";

// Sur la fiche d'un appareil plus cher que le maximum : de combien. Il reste achetable, on le dit seulement.
export default function BudgetNote({ price }: { price: number }) {
  const over = overBudget(price, useBudget());
  if (over === null) return null;
  return <p className="rounded-lg border border-line bg-surface-2 p-3 text-sm">{formatPrice(over)} au-dessus de votre budget.</p>;
}

// Le rappel du budget sur les pages d'après : ce qui est grisé s'explique, et se retire d'un toucher.
export function BudgetReminder() {
  const budget = useBudget();
  if (!budget) return null;
  return (
    <p className="flex flex-wrap items-center justify-center gap-x-3 text-center text-sm">
      <span>
        Votre budget : <strong>{budgetLabel(budget)}</strong>
      </span>
      <button type="button" className="min-h-9 font-semibold text-blue-ink underline" onClick={() => setBudget(null)}>
        Retirer
      </button>
    </p>
  );
}
