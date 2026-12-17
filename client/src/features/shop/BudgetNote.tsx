"use client";

import { type Budget, budgetGap, inBudget } from "./budget";
import BudgetPicker from "./BudgetPicker";
import { setBudget, useBudget } from "./useBudget";

// En tête de la fiche d'un appareil hors budget : pourquoi. Il reste achetable, on le dit seulement.
export default function BudgetNote({ price }: { price: number }) {
  const gap = budgetGap(price, useBudget());
  if (gap === null) return null;
  return <p className="rounded-lg border border-red bg-red-soft p-3 text-sm font-semibold">Hors budget : {gap.charAt(0).toLowerCase() + gap.slice(1)}.</p>;
}

// Sur les pages d'après la liste des séries : le même bouton « Budget », pour le changer sans revenir en arrière. Tout ce
// qui est grisé se met à jour aussitôt. `prices` : les prix en stock de la page (ils choisissent les fourchettes proposées).
export function BudgetBar({ prices }: { prices: number[] }) {
  const budget = useBudget();
  const count = (next: Budget | null) => (next ? prices.filter((price) => inBudget(price, next)).length : prices.length);
  return (
    <div className="mx-auto flex w-full max-w-sm justify-center">
      <BudgetPicker value={budget} count={count} onApply={setBudget} ownRow confirmOnly />
    </div>
  );
}
