"use client";

import { type FormEvent, useRef, useState } from "react";
import { plural } from "./filterOptions";
import { type Bounds, type Budget, budgetLabel, makeBudget } from "./budget";
import BudgetSides, { written } from "./BudgetSides";
import RemoveFilter from "./RemoveFilter";

type Props = { value: Budget | null; bounds: Bounds | null; count: (budget: Budget | null) => number; onApply: (budget: Budget | null) => void };

const nameOf = (value: Budget | null) => (value ? `Budget : ${budgetLabel(value)}` : "Budget : tous les prix");

const amountsOf = (value: Budget | null) => ({ min: written(value?.min ?? null), max: written(value?.max ?? null) });

// Le budget ouvert dans le bloc de gauche (27/12). Pas de bouton : une rondelle s'applique en la lâchant, un montant avec Entrée ou
// en quittant le bloc.
export default function BudgetSliders({ value, bounds, count, onApply }: Props) {
  const form = useRef<HTMLFormElement>(null);
  const [amounts, setAmounts] = useState(() => amountsOf(value));
  // Un budget changé ailleurs remet les montants à jour, sans recréer le formulaire : au clavier, la rondelle garde le focus.
  const [shown, setShown] = useState(nameOf(value));
  if (shown !== nameOf(value)) {
    setShown(nameOf(value));
    setAmounts(amountsOf(value));
  }
  // Des montants sans aucun résultat ne changent rien à la liste.
  const [empty, setEmpty] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    const budget = makeBudget(amounts.min, amounts.max);
    const found = count(budget);
    setEmpty(found === 0);
    const unchanged = (budget?.min ?? null) === (value?.min ?? null) && (budget?.max ?? null) === (value?.max ?? null);
    if (found > 0 && !unchanged) onApply(budget);
  }

  return (
    <form
      ref={form}
      className="budget-inline"
      aria-label={nameOf(value)}
      onSubmit={submit}
      onKeyDown={(event) => {
        if (event.key === "Enter" && event.target instanceof HTMLInputElement) submit(event);
      }}
      onBlur={(event) => {
        if (event.target instanceof HTMLInputElement && !event.currentTarget.contains(event.relatedTarget)) submit(event);
      }}
    >
      <div className="filter-group-head">
        <span className="filter-label">Budget</span>
        {/* Ce que donnerait la barre, avant de la lâcher. */}
        <span className="budget-count" role="status">
          {plural(count(makeBudget(amounts.min, amounts.max)), "résultat")}
        </span>
        {value ? <RemoveFilter label="Budget" onRemove={() => onApply(null)} /> : null}
      </div>
      <BudgetSides amounts={amounts} bounds={bounds} onChange={setAmounts} onRelease={() => form.current?.requestSubmit()} />
      {empty ? (
        <p role="status" className="budget-ink text-center text-xs">
          Aucun résultat entre ces prix
        </p>
      ) : null}
    </form>
  );
}
