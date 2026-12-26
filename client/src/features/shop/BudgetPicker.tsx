"use client";

import { type FormEvent, useRef, useState } from "react";
import { CashIcon, ChevronDownIcon } from "@/components/ui/icons";
import { WindowHead } from "@/components/ui/Window";
import { type Budget, budgetLabel, budgetShort, makeBudget } from "./budget";
import RemoveFilter from "./RemoveFilter";

const PRESETS: Budget[] = [
  { min: null, max: 50_000 },
  { min: 50_000, max: 100_000 },
  { min: 100_000, max: 200_000 },
  { min: 200_000, max: null },
];
const written = (value: number | null) => (value === null ? "" : new Intl.NumberFormat("fr-FR").format(value));
// Une fourchette toute prête, assez courte pour tenir en deux colonnes sur un petit téléphone.
const presetLabel = ({ min, max }: Budget) =>
  min === null ? `Moins de ${written(max)}` : max === null ? `Plus de ${written(min)}` : `${written(min)} à ${written(max)}`;
// Des chiffres seulement, rangés par milliers pendant la saisie.
const typed = (text: string) => written(Number(text.replace(/\D/g, "")) || null);

// Le bouton « Budget » de la capsule et sa fenêtre (17/12) : deux montants, des fourchettes toutes prêtes, et un bouton
// de confirmation qui dit d'avance combien de résultats il y aura. Rien ne change tant qu'il n'est pas touché. Feuille du
// bas sur téléphone, fenêtre au centre sur ordinateur ; l'élément natif <dialog> gère le fond, le focus et Échap.
export default function BudgetPicker({
  presets = PRESETS,
  value,
  count,
  clearable = false,
  quick = false,
  onApply,
}: {
  // Les fourchettes toutes prêtes ; sans rien dire, celles des appareils.
  presets?: Budget[];
  value: Budget | null;
  count: (budget: Budget | null) => number;
  // Une croix enlève le budget d'un geste, sans ouvrir la fenêtre.
  clearable?: boolean;
  // Les fourchettes toutes prêtes se choisissent aussi sous le bouton, sans ouvrir la fenêtre : le bloc de gauche des accessoires.
  quick?: boolean;
  onApply: (budget: Budget | null) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const removable = clearable && value !== null;
  const draft = makeBudget(min, max);
  const found = count(draft);

  function fill(budget: Budget | null) {
    setMin(written(budget?.min ?? null));
    setMax(written(budget?.max ?? null));
  }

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
    fill(value);
    dialog.current?.showModal();
  }

  const useful = presets.filter((preset) => count(preset) > 0);
  const same = (budget: Budget | null, { min, max }: Budget) => budget?.min === min && budget?.max === max;
  const picker = (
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
          <div className="grid grid-cols-2 gap-2 text-sm">
            {useful.map((preset) => (
              <button
                key={presetLabel(preset)}
                type="button"
                className="chip justify-center text-center"
                aria-pressed={same(draft, preset)}
                onClick={() => fill(preset)}
              >
                {presetLabel(preset)}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="min-w-0">
              <span className="label">Minimum (DA)</span>
              <input className="input w-full" inputMode="numeric" autoComplete="off" placeholder="Aucun" value={min} onChange={(event) => setMin(typed(event.target.value))} />
            </label>
            <label className="min-w-0">
              <span className="label">Maximum (DA)</span>
              <input className="input w-full" inputMode="numeric" autoComplete="off" placeholder="Aucun" value={max} onChange={(event) => setMax(typed(event.target.value))} />
            </label>
          </div>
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
  if (!quick || useful.length < 2) return picker;
  return (
    <div className="budget-quick">
      {picker}
      <div role="group" aria-label="Fourchettes de prix">
        {useful.map((preset) => (
          <button key={presetLabel(preset)} type="button" className="chip" aria-pressed={same(value, preset)} onClick={() => apply(same(value, preset) ? null : preset)}>
            {presetLabel(preset)}
          </button>
        ))}
      </div>
    </div>
  );
}
