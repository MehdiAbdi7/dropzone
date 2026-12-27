"use client";

import { type FormEvent, useRef, useState } from "react";
import { CashIcon, ChevronDownIcon } from "@/components/ui/icons";
import { WindowHead } from "@/components/ui/Window";
import { type Bounds, type Budget, budgetLabel, budgetShort, makeBudget } from "./budget";
import BudgetSides, { written } from "./BudgetSides";
import RemoveFilter from "./RemoveFilter";

// Le bouton « Budget » et sa fenêtre (17/12) : un minimum et un maximum, écrits ou réglés au curseur (27/12), et un bouton de
// confirmation qui dit d'avance combien de résultats il y aura. Rien ne change tant qu'il n'est pas touché. Feuille du bas sur
// téléphone, fenêtre au centre sur ordinateur ; l'élément natif <dialog> gère le fond, le focus et Échap.
export default function BudgetPicker({
  bounds,
  value,
  count,
  clearable = false,
  onApply,
}: {
  // Les bouts des curseurs.
  bounds: Bounds | null;
  value: Budget | null;
  count: (budget: Budget | null) => number;
  // Une croix enlève le budget d'un geste, sans ouvrir la fenêtre.
  clearable?: boolean;
  onApply: (budget: Budget | null) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [amounts, setAmounts] = useState({ min: "", max: "" });
  const removable = clearable && value !== null;
  const draft = makeBudget(amounts.min, amounts.max);
  const found = count(draft);

  function apply(budget: Budget | null) {
    dialog.current?.close();
    onApply(budget);
    window.scrollTo({ top: 0 });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (found > 0) apply(draft);
  }

  const name = value ? `Budget : ${budgetLabel(value)}` : "Budget : tous les prix";
  function open() {
    setAmounts({ min: written(value?.min ?? null), max: written(value?.max ?? null) });
    dialog.current?.showModal();
  }

  return (
    <div className="filter-picker">
      <button type="button" aria-haspopup="dialog" aria-label={name} data-active={value ? "" : undefined} onClick={open} className="filter-trigger budget-trigger">
        <span className="filter-label">Budget</span>
        <span className="flex min-w-0 items-center gap-2">
          <CashIcon size={18} className="shrink-0" />
          <span className="filter-long truncate">{value ? budgetLabel(value) : "Tous les prix"}</span>
          <span className="filter-short truncate">{value ? budgetShort(value) : "Budget"}</span>
        </span>
        {removable ? null : <ChevronDownIcon size={16} className="filter-chevron" />}
      </button>
      {removable ? <RemoveFilter label="Budget" onRemove={() => apply(null)} /> : null}

      <dialog
        ref={dialog}
        aria-label="Votre budget"
        className="window budget-dialog"
        data-size="sm"
      >
        <span className="neon-tube window-tube" aria-hidden="true" />
        <WindowHead title="Votre budget" onClose={() => dialog.current?.close()} />
        <form onSubmit={submit} className="contents">
          <div className="window-body">
            <BudgetSides amounts={amounts} bounds={bounds} onChange={setAmounts} />
          </div>
          <div className="dialog-footer">
            <button type="button" className="btn btn-secondary" disabled={!value && !draft} onClick={() => apply(null)}>
              Effacer
            </button>
            <button type="submit" className="btn budget-confirm flex-1" disabled={found === 0}>
              {found === 0 ? "Aucun résultat" : draft ? `Voir ${found} résultat${found > 1 ? "s" : ""}` : "Voir tout"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
