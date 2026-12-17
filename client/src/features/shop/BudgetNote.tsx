"use client";

import { budgetGap } from "./budget";
import BudgetPicker from "./BudgetPicker";
import { setBudget, useBudget } from "./useBudget";

// En tête de la fiche d'un appareil hors budget : pourquoi. Il reste achetable, on le dit seulement.
export default function BudgetNote({ price }: { price: number }) {
  const gap = budgetGap(price, useBudget());
  if (gap === null) return null;
  return (
    <div className="rounded-lg border border-red bg-red-soft p-3 text-sm font-semibold">
      Hors budget : {gap.charAt(0).toLowerCase() + gap.slice(1)}. <BudgetControl variant="link" />
    </div>
  );
}

// Sur les pages d'après la liste des séries, le budget se change sur place (dans la barre des étapes, ou sous le message
// « hors budget ») et tout ce qui est grisé se met à jour aussitôt. Rien ne disparaît : toutes les fourchettes sont proposées.
export function BudgetControl({ variant = "pill" }: { variant?: "pill" | "link" }) {
  return <BudgetPicker value={useBudget()} count={() => 1} onApply={setBudget} variant={variant} />;
}
