"use client";

import { type CSSProperties, useRef, useState } from "react";
import BrandLogo from "@/components/ui/BrandLogo";
import { CheckIcon, ChevronDownIcon } from "@/components/ui/icons";
import Window, { WindowBody, WindowHead } from "@/components/ui/Window";
import type { PickerOption } from "./filterOptions";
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
  options,
  value,
  clearable = false,
  lockedText,
  onChange,
}: {
  label: string;
  // Le texte du bouton quand rien n'est choisi, sur ordinateur (« Tous », « Toutes »). Sur
  // téléphone le bouton dit son nom : l'étiquette est cachée par manque de place.
  emptyText: string;
  // Sur téléphone, quand rien n'est choisi : le nom du filtre par défaut.
  mobileEmptyText?: string;
  options: PickerOption[];
  // `undefined` : pas encore choisi, alors que `null` est un choix de la liste (« Tous les types »).
  value: string | null | undefined;
  // Une croix enlève le choix d'un geste. Pas pour un choix obligatoire (la marque de la vitrine).
  clearable?: boolean;
  // Grisé, avec ce qu'il faut faire d'abord (« Choisissez une marque »).
  lockedText?: string;
  onChange: (value: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const removable = clearable && value != null;
  const chosen = options.find((option) => option.value === value);
  // Une liste avec au moins un logo garde la même case sur chaque ligne : les noms restent alignés (19/12).
  const hasLogos = options.some((option) => option.logoUrl);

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
    <div ref={listRef} role="listbox" aria-label={label} className="filter-list">
      {options.map((option) => {
        const selected = option.value === value;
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
            {hasLogos && option.value !== null ? (
              <span className="flex w-[34px] shrink-0 justify-center">
                <BrandLogo url={option.logoUrl} size={16} width={option.logoUrl?.startsWith("/brands/") ? 34 : 16} />
              </span>
            ) : null}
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
          <BrandLogo url={chosen?.logoUrl ?? null} size={16} width={chosen?.logoUrl?.startsWith("/brands/") ? 34 : 16} />
          {/* Sur téléphone, le texte rétrécit juste assez pour s'écrire en entier : il connaît son nombre de lettres et la
              place du logo (components.css, `.filter-value`). */}
          <span
            className="filter-value truncate"
            style={{ "--chars": chosen && value != null ? chosen.label.length : label.length, "--logo": !chosen?.logoUrl ? "0px" : chosen.logoUrl.startsWith("/brands/") ? "34px" : "16px" } as CSSProperties}
          >{chosen && value != null ? chosen.label : <span className="filter-long">{lockedText ?? emptyText}</span>}</span>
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
