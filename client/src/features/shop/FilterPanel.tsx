"use client";

import { type ReactNode, useState } from "react";
import { DialogFooter } from "@/components/ui/DialogFooter";
import { CloseIcon, SettingsIcon } from "@/components/ui/icons";
import Window, { WindowBody, WindowHead } from "@/components/ui/Window";

// Les filtres d'une catégorie de la Boutique (24/12, demande de Mehdi : que le client trouve facilement ce qu'il cherche), les mêmes
// pour les appareils et les accessoires. Les mêmes champs à trois places, une seule visible à la fois (shop-filters.css) :
// - PC : un bloc à gauche, qui suit le défilement ;
// - tablette : une capsule au-dessus ;
// - téléphone : une fenêtre, ouverte par un bouton. `outside` reste dehors à côté de lui.
// `always` se voit toujours : sous ces boutons, en haut de la capsule, au-dessus des produits sur PC.
export default function FilterPanel({
  title = "Filtres et tri",
  applied,
  toggle = null,
  outside = null,
  always = null,
  block,
  action,
  onClear,
  children,
}: {
  // Le nom du bouton du téléphone et de sa fenêtre : ce qu'on y trouve.
  title?: string;
  // Les choix en cours, sans ceux des champs `outside`.
  applied: { label: string; budget: boolean; remove: () => void }[];
  // L'interrupteur « Dispo » (26/12) : à côté du bouton, et en tête du bloc sur PC.
  toggle?: ReactNode;
  // Les champs toujours visibles à côté du bouton : la marque et la série d'un appareil.
  outside?: ReactNode;
  // Un choix à ne jamais cacher dans la fenêtre : l'usage d'un PC, le type d'un accessoire.
  always?: ReactNode;
  // Les champs du bloc de gauche quand ils ont la place de montrer leurs choix (les accessoires) ; sans rien dire, les autres champs.
  block?: ReactNode;
  // Le bouton de la fenêtre : « Voir 12 PC ».
  action: string;
  // Tout effacer ; `null` : rien à effacer.
  onClear: (() => void) | null;
  // Les autres champs.
  children: (inWindow: boolean) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const clear = onClear ? (
    <button type="button" className="filter-clear" onClick={onClear}>
      Tout effacer
    </button>
  ) : null;

  return (
    <>
      {always ? <div className="filters-always">{always}</div> : null}
      <div className="shop-filters">
        <div className="filter-capsule filters-bar">
          <button type="button" className="filter-trigger filters-bar-open" aria-haspopup="dialog" data-active={applied.length > 0 ? "" : undefined} onClick={() => setOpen(true)}>
            <SettingsIcon size={18} />
            {title}
            {applied.length > 0 ? <span className="filters-bar-count">{applied.length}</span> : null}
          </button>
          {toggle}
          {outside}
          {always}
        </div>
        <div className="filter-capsule filters-capsule">
          {always}
          {children(false)}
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
          <div className="filter-stack">{block ?? children(false)}</div>
        </div>

        <Window open={open} label={title} size="sm" onClose={close}>
          <WindowHead title={title} onClose={close} />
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
      </div>
    </>
  );
}
