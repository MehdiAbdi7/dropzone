"use client";

import { type CSSProperties, type ReactNode, useRef, useState } from "react";
import BrandLogo from "@/components/ui/BrandLogo";
import { CheckIcon, ChevronDownIcon } from "@/components/ui/icons";
import Window, { WindowBody, WindowHead } from "@/components/ui/Window";
import { brandLook } from "@/config/brandLogos";
import { type PickerOption, plural } from "./filterOptions";
import RemoveFilter from "./RemoveFilter";
import { useListDismiss } from "./useListDismiss";

// Un bouton de filtre de la capsule de la Boutique (« Type », « Marque ») et sa liste (25/11,
// demande de Mehdi : des listes plutôt que des puces). La liste s'ouvre dans la même fenêtre que les autres (24/12, demande de
// Mehdi) : au centre sur ordinateur, une feuille du bas sur téléphone. Une ligne : coche devant le choix, logo, nom, nombre à
// droite.
export default function FilterPicker({
  label,
  emptyText,
  mobileEmptyText,
  icon,
  options,
  value,
  clearable = false,
  lockedText,
  unit,
  onChange,
}: {
  label: string;
  // Le texte du bouton quand rien n'est choisi, sur ordinateur (« Tous », « Toutes »). Sur
  // téléphone le bouton dit son nom : l'étiquette est cachée par manque de place.
  emptyText: string;
  // Sur téléphone, quand rien n'est choisi : le nom du filtre par défaut.
  mobileEmptyText?: string;
  // Devant la valeur, comme le billet du budget : « Prix croissant » seul ne dit pas que c'est le tri.
  icon?: ReactNode;
  options: PickerOption[];
  // `undefined` : pas encore choisi, alors que `null` est un choix de la liste (« Tous les types »).
  value: string | null | undefined;
  // Une croix enlève le choix d'un geste. Pas pour un choix obligatoire (la marque de la vitrine).
  clearable?: boolean;
  // Grisé, avec ce qu'il faut faire d'abord (« Choisissez une marque »).
  lockedText?: string;
  // Ce que compte `detail` quand c'est un nombre seul (« modèle »), écrit sur les tuiles.
  unit?: string;
  onChange: (value: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const removable = clearable && value != null;
  const chosen = options.find((option) => option.value === value);
  // Des marques : des tuiles, avec leur vrai logo (26/12, demande de Mehdi).
  const tiles = options.some((option) => option.logoUrl);
  const lookOf = (option: PickerOption | undefined) => (option?.logoUrl ? brandLook(option.label, option.logoUrl) : null);
  const chosenNamed = lookOf(chosen)?.named;

  // La fermeture et le clavier (Échap, flèches) : voir useListDismiss.
  const { close, onKeyDown } = useListDismiss({ open, popover: false, rootRef, triggerRef, listRef, setOpen });

  // Un choix change toute la liste en dessous, souvent pour une plus courte : sans remonter, la
  // page restait scrollée en bas et le pied de page remplissait l'écran (remarque de Mehdi, 25/11).
  // On remonte donc en haut à chaque choix, sans animation : le contenu a déjà changé.
  // Rechoisir la valeur déjà cochée ne change rien : pas de nouvelle entrée dans l'historique du
  // navigateur (le bouton « précédent » n'aurait semblé rien faire), pas de saut en haut.
  function choose(next: string | null) {
    close();
    if (next !== value) {
      onChange(next);
      window.scrollTo({ top: 0 });
    }
  }

  const list = (
    <div ref={listRef} role="listbox" aria-label={label} className={tiles ? "brand-tiles" : "filter-list"} data-many={options.length > 8 ? "" : undefined}>
      {options.map((option) => {
        const selected = option.value === value;
        if (tiles && option.value !== null) {
          const look = lookOf(option);
          return (
            <button key={option.value} type="button" role="option" aria-selected={selected} aria-label={`${option.label}, ${option.detail}`} data-current={selected ? "" : undefined} data-deep={look?.deep} style={{ "--brand": look?.color } as CSSProperties} onClick={() => choose(option.value)} className="brand-tile">
              <span>
                {option.logoUrl ? <BrandLogo name={option.label} url={option.logoUrl} /> : null}
                {look?.named ? null : <span className="min-w-0 truncate">{option.label}</span>}
              </span>
              <small className={option.outOfBudget ? "budget-ink" : undefined}>{unit ? plural(Number(option.detail), unit) : option.detail}</small>
              {selected ? (
                <span className="filter-check">
                  <CheckIcon size={16} />
                </span>
              ) : null}
            </button>
          );
        }
        return (
          <button
            key={option.value ?? "tous"}
            type="button"
            role="option"
            aria-selected={selected}
            data-current={selected ? "" : undefined}
            onClick={() => choose(option.value)}
            className={`filter-option ${option.value === null ? "filter-option-all" : ""}`}
          >
            <span className="filter-check">{selected ? <CheckIcon size={16} /> : null}</span>
            <span className="min-w-0 flex-1 truncate">{option.label}</span>
            <span className={`filter-detail ${option.outOfBudget ? "budget-ink" : ""}`}>{option.detail}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div ref={rootRef} className="filter-picker">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        // Sur téléphone l'étiquette est cachée une fois une valeur choisie : le nom accessible
        // dit toujours de quel filtre il s'agit.
        aria-label={`${label} : ${chosen && value != null ? chosen.label : (lockedText ?? emptyText)}`}
        disabled={lockedText !== undefined}
        data-active={value != null ? "" : undefined}
        onClick={() => setOpen(true)}
        className="filter-trigger"
      >
        <span className="filter-label">{label}</span>
        <span className="flex min-w-0 items-center gap-2">
          {/* Une marque choisie a son logo : pas d'icône en plus. */}
          {chosen?.logoUrl ? null : icon}
          {chosen?.logoUrl ? <BrandLogo name={chosen.label} url={chosen.logoUrl} /> : null}
          {/* Sur téléphone, le texte rétrécit juste assez pour s'écrire en entier : il connaît son nombre de lettres et la
              place du logo (components.css, `.filter-value`). */}
          {chosenNamed ? null : (
            <span className="filter-value truncate" style={{ "--chars": chosen && value != null ? (chosen.short ?? chosen.label).length : label.length, "--logo": chosen?.logoUrl ? "1.875rem" : "0px" } as CSSProperties}>
              {chosen && value != null ? (chosen.short ?? chosen.label) : <span className="filter-long">{lockedText ?? emptyText}</span>}
            </span>
          )}
          {value == null ? <span className="filter-short">{mobileEmptyText ?? label}</span> : null}
        </span>
        {removable ? null : <ChevronDownIcon size={16} className="filter-chevron" />}
      </button>
      {removable ? <RemoveFilter label={label} onRemove={() => choose(null)} /> : null}

      <Window open={open} label={label} size="sm" onClose={close} onKeyDown={onKeyDown}>
        <WindowHead title={label} onClose={close} />
        <WindowBody>{list}</WindowBody>
      </Window>
    </div>
  );
}
