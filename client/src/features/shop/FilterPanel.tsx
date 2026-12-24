"use client";

import { type ReactNode, useState } from "react";
import { DialogFooter } from "@/components/ui/DialogFooter";
import { CloseIcon, SettingsIcon } from "@/components/ui/icons";
import Window, { WindowBody, WindowHead } from "@/components/ui/Window";

// Les filtres d'une catégorie de la Boutique (24/12, demande de Mehdi : que le client trouve facilement ce qu'il cherche), les mêmes
// pour les appareils et les accessoires. Les mêmes champs à trois places, une seule visible à la fois (shop-filters.css) :
// - la vitrine, et les résultats sur tablette : une capsule au-dessus ;
// - les résultats sur PC : un bloc à gauche, qui suit le défilement ;
// - téléphone : une fenêtre, ouverte par un bouton. `outside` reste dehors à côté de lui : c'est le champ qui fait vivre la
//   vitrine (la marque d'un appareil, le type d'un accessoire).
export default function FilterPanel({
  searching,
  applied,
  outside,
  action,
  onClear,
  children,
}: {
  // La page montre des résultats, et non la vitrine.
  searching: boolean;
  // Les choix en cours, sans celui du champ `outside`.
  applied: { label: string; remove: () => void }[];
  outside: ReactNode;
  // Le bouton de la fenêtre : « Voir 12 PC », « Voir les séries ».
  action: string;
  // Tout effacer ramène à la vitrine ; c'est le seul geste qui y ramène. `null` : on y est déjà.
  onClear: (() => void) | null;
  // Les champs. Dans la fenêtre, sans `outside`. `null` : rien d'autre à choisir.
  children: ((inWindow: boolean) => ReactNode) | null;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const clear = onClear ? (
    <button type="button" className="filter-clear" onClick={onClear}>
      Tout effacer
    </button>
  ) : null;

  return (
    <div className="shop-filters">
      <div className="filter-capsule filters-bar">
        {children ? (
          <button type="button" className="filter-trigger filters-bar-open" aria-haspopup="dialog" data-active={applied.length > 0 ? "" : undefined} onClick={() => setOpen(true)}>
            <SettingsIcon size={18} />
            Filtres et tri
            {applied.length > 0 ? <span className="filters-bar-count">{applied.length}</span> : null}
          </button>
        ) : null}
        {outside}
      </div>
      <div className="filter-capsule filters-capsule">{children ? children(false) : outside}</div>
      {applied.length > 0 ? (
        <ul className="filters-chips" aria-label="Filtres en cours">
          {applied.map(({ label, remove }) => (
            <li key={label}>
              <button type="button" className="chip" aria-label={`Enlever le filtre ${label}`} onClick={remove}>
                {label}
                <CloseIcon size={14} />
              </button>
            </li>
          ))}
          {clear ? <li>{clear}</li> : null}
        </ul>
      ) : null}

      {searching && children ? (
        <div className="filter-block">
          <div className="filter-block-head">
            <p className="window-title">Filtres et tri</p>
            {clear}
          </div>
          <div className="filter-stack">{children(false)}</div>
        </div>
      ) : null}

      {children ? (
        <Window open={open} label="Filtres et tri" size="sm" onClose={close}>
          <WindowHead title="Filtres et tri" onClose={close} />
          <WindowBody>
            <div className="filter-stack">{children(true)}</div>
          </WindowBody>
          <DialogFooter>
            {onClear ? (
              <button type="button" className="btn btn-secondary" onClick={onClear}>
                Tout effacer
              </button>
            ) : null}
            <button type="button" className="btn btn-primary" onClick={close}>
              {action}
            </button>
          </DialogFooter>
        </Window>
      ) : null}
    </div>
  );
}
