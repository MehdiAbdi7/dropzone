"use client";

import { type FormEvent, useId, useRef, useState } from "react";
import { CashIcon, ChevronDownIcon, CloseIcon } from "@/components/ui/icons";
import { type Budget, budgetLabel, budgetShort, makeBudget } from "./budget";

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
  value,
  count,
  onApply,
  ownRow = false,
  variant = "filter",
}: {
  value: Budget | null;
  count: (budget: Budget | null) => number;
  onApply: (budget: Budget | null) => void;
  // Sur téléphone, quand il y a déjà deux listes (marque et usage) : le budget prend sa propre ligne.
  ownRow?: boolean;
  // « filter » : dans la barre de la liste des séries. « pill » (posé sur la photo ou l'affiche) et « link » (sous le message
  // « hors budget ») : rien ne disparaît (on grise), on confirme sans compter et la page ne remonte pas.
  variant?: "filter" | "pill" | "link";
}) {
  const confirmOnly = variant !== "filter";
  const dialog = useRef<HTMLDialogElement>(null);
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const titleId = useId();
  const draft = makeBudget(min, max);
  const found = count(draft);

  function fill(budget: Budget | null) {
    setMin(written(budget?.min ?? null));
    setMax(written(budget?.max ?? null));
  }

  function apply(budget: Budget | null) {
    dialog.current?.close();
    onApply(budget);
    if (!confirmOnly) window.scrollTo({ top: 0 });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (confirmOnly || found > 0) apply(draft);
  }

  const name = value ? `Budget : ${budgetLabel(value)}` : "Budget : tous les prix";
  function open() {
    fill(value);
    dialog.current?.showModal();
  }
  const wrapper =
    variant === "filter" ? `filter-picker ${ownRow ? "max-sm:order-last max-sm:!basis-full" : "max-sm:!flex-none"}` : "contents";

  return (
    <div className={wrapper}>
      {variant === "link" ? (
        <button type="button" aria-haspopup="dialog" className="budget-link" onClick={open}>
          Changer mon budget
        </button>
      ) : variant === "pill" ? (
        <button type="button" aria-haspopup="dialog" aria-label={name} data-active={value ? "" : undefined} className="budget-pill" onClick={open}>
          {/* Le mot « Budget » reste toujours écrit (17/12) : sous l'icône sur téléphone, avec le montant à côté sur ordinateur. */}
          <CashIcon size={18} />
          <span className="budget-word">Budget</span>
          {value ? <span className="truncate max-lg:hidden">{budgetShort(value)}</span> : null}
        </button>
      ) : (
        <button type="button" aria-haspopup="dialog" aria-label={name} data-active={value ? "" : undefined} onClick={open} className="filter-trigger budget-trigger">
          <span className="filter-label">Budget</span>
          <span className="flex min-w-0 items-center gap-2">
            <CashIcon size={18} className="shrink-0" />
            <span className="truncate max-sm:hidden">{value ? budgetLabel(value) : "Tous les prix"}</span>
            <span className="truncate sm:hidden">{value ? (ownRow ? `Budget : ${budgetLabel(value)}` : budgetShort(value)) : "Budget"}</span>
          </span>
          <ChevronDownIcon size={16} className="filter-chevron" />
        </button>
      )}

      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="budget-dialog m-auto max-h-[92dvh] w-[min(26rem,calc(100vw-1rem))] overflow-y-auto rounded-2xl border border-line bg-surface p-0 text-left text-base font-normal tracking-normal text-ink normal-case backdrop:bg-black/70 max-sm:mb-2"
      >
        <form onSubmit={submit} className="space-y-4 p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id={titleId} className="text-xl">
              Votre budget
            </h2>
            <button type="button" className="icon-btn" aria-label="Fermer" onClick={() => dialog.current?.close()}>
              <CloseIcon size={18} />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {PRESETS.filter((preset) => count(preset) > 0).map((preset) => (
              <button
                key={presetLabel(preset)}
                type="button"
                className="chip justify-center text-center"
                aria-pressed={draft?.min === preset.min && draft?.max === preset.max}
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
          <div className="flex gap-2">
            <button type="button" className="btn btn-secondary" disabled={!value && !draft} onClick={() => apply(null)}>
              Effacer
            </button>
            <button type="submit" className="btn budget-confirm flex-1" disabled={!confirmOnly && found === 0}>
              {confirmOnly ? "Confirmer" : found === 0 ? "Aucun résultat" : draft ? `Voir ${found} résultat${found > 1 ? "s" : ""}` : "Voir tout"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
