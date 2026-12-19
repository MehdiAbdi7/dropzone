"use client";

import { useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import BrandLogo from "@/components/ui/BrandLogo";
import { CheckIcon, ChevronDownIcon, CloseIcon } from "@/components/ui/icons";
import type { PickerOption } from "./filterOptions";
import { useListDismiss } from "./useListDismiss";

// Un bouton de filtre de la capsule de la Boutique (« Type », « Marque ») et sa liste (25/11,
// demande de Mehdi : des listes plutôt que des puces). Sur ordinateur, la liste s'ouvre sous le
// bouton ; sur téléphone, c'est une feuille du bas, avec le fond assombri.
// Les lignes sont les mêmes des deux côtés : coche devant le choix, logo, nom,
// nombre à droite.
export default function FilterPicker({
  label,
  emptyText,
  mobileEmptyText,
  options,
  value,
  onChange,
}: {
  label: string;
  // Le texte du bouton quand rien n'est choisi, sur ordinateur (« Tous », « Toutes »). Sur
  // téléphone le bouton dit son nom : l'étiquette est cachée par manque de place.
  emptyText: string;
  // Sur téléphone, quand rien n'est choisi : le nom du filtre par défaut.
  mobileEmptyText?: string;
  options: PickerOption[];
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  // Choisi à l'ouverture : la page ne change pas de forme pendant que la liste est ouverte.
  const [asSheet, setAsSheet] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const chosen = options.find((option) => option.value === value);
  // Une liste avec au moins un logo garde la même case sur chaque ligne : les noms restent alignés (19/12).
  const hasLogos = options.some((option) => option.logoUrl);

  function openList() {
    setAsSheet(!window.matchMedia("(min-width: 640px)").matches);
    setOpen(true);
  }

  // La fermeture et le clavier (Échap, Tab, flèches, clic en dehors) : voir useListDismiss.
  const { close, onKeyDown } = useListDismiss({ open, popover: !asSheet, rootRef, triggerRef, listRef, setOpen });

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
            <span className="filter-detail">{option.detail}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div ref={rootRef} className="filter-picker" onKeyDown={asSheet ? undefined : onKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        // Sur téléphone l'étiquette est cachée une fois une valeur choisie : le nom accessible
        // dit toujours de quel filtre il s'agit.
        aria-label={`${label} : ${chosen && value !== null ? chosen.label : emptyText}`}
        data-active={value !== null ? "" : undefined}
        onClick={() => (open ? setOpen(false) : openList())}
        className="filter-trigger"
      >
        <span className="filter-label">{label}</span>
        <span className="flex min-w-0 items-center gap-2">
          <BrandLogo url={chosen?.logoUrl ?? null} size={16} width={chosen?.logoUrl?.startsWith("/brands/") ? 34 : 16} />
          <span className="truncate">{chosen && value !== null ? chosen.label : <span className="max-sm:hidden">{emptyText}</span>}</span>
          {value === null ? <span className="sm:hidden">{mobileEmptyText ?? label}</span> : null}
        </span>
        <ChevronDownIcon size={16} className="filter-chevron" />
      </button>

      {open && !asSheet ? <div className="filter-pop">{list}</div> : null}

      {open && asSheet
        ? createPortal(
            <div className="picker-layer" onKeyDown={onKeyDown}>
              <button type="button" aria-label="Fermer la liste" tabIndex={-1} onClick={close} className="picker-backdrop" />
              <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="picker-panel is-themed">
                <div className="picker-head">
                  <h2 id={titleId} className="text-base font-extrabold">
                    {label}
                  </h2>
                  <button type="button" aria-label="Fermer" onClick={close} className="icon-btn">
                    <CloseIcon size={18} />
                  </button>
                </div>
                <div className="picker-list">{list}</div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
