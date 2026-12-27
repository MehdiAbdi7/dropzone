"use client";

import type { ReactNode } from "react";
import { CloseIcon } from "@/components/ui/icons";

// Les filtres d'une catégorie de la Boutique (24/12, demande de Mehdi : que le client trouve facilement ce qu'il cherche), les mêmes
// pour les appareils et les accessoires. Deux places, une seule visible à la fois (shop-filters.css) :
// - PC et tablette couchée : un bloc à gauche, qui suit le défilement ;
// - téléphone et tablette debout : une case par filtre (27/12).
// `always` se voit toujours : avec les cases, et au-dessus des produits sur PC.
export default function FilterPanel({
  applied,
  toggle = null,
  fields,
  always = null,
  block,
  onClear,
  children,
}: {
  // Les choix en cours.
  applied: { label: string; budget: boolean; remove: () => void }[];
  // L'interrupteur « En stock uniquement » (26/12) : avec les cases, et en tête du bloc sur PC.
  toggle?: ReactNode;
  // Les cases du téléphone et de la tablette debout.
  fields: ReactNode;
  // Un choix toujours visible : l'usage d'un PC, le type d'un accessoire.
  always?: ReactNode;
  // Les champs du bloc de gauche quand ils ont la place de montrer leurs choix (les accessoires) ; sans rien dire, les autres champs.
  block?: ReactNode;
  // Tout effacer ; `null` : rien à effacer.
  onClear: (() => void) | null;
  // Les autres champs.
  children: ReactNode;
}) {
  const clear = onClear ? (
    <button type="button" className="filter-clear" onClick={onClear}>
      Tout effacer
    </button>
  ) : null;

  return (
    <>
      {always ? <div className="filters-always">{always}</div> : null}
      <div className="shop-filters">
        <div className="filter-capsule filters-bar" data-fields="">
          {fields}
          {always}
          {toggle}
        </div>
        {applied.length > 0 ? (
          <ul className="filters-chips" aria-label="Filtres en cours">
            {applied.map(({ label, budget, remove }) => (
              <li key={label}>
                <button type="button" className={`chip ${budget ? "budget-ink" : ""}`} aria-label={`Enlever le filtre ${label}`} onClick={remove}>
                  {label}
                  <CloseIcon size={14} />
                </button>
              </li>
            ))}
            {clear ? <li>{clear}</li> : null}
          </ul>
        ) : null}

        <div className="filter-block neon-deco">
          <div className="filter-block-head">
            <p className="window-title">Filtres et tri</p>
            <div className="filter-block-actions">
              {clear}
              {toggle}
            </div>
          </div>
          <div className="filter-stack">{block ?? children}</div>
        </div>

      </div>
    </>
  );
}
