"use client";

import { type ReactNode, useState } from "react";
import { DialogFooter } from "@/components/ui/DialogFooter";
import { CloseIcon, SettingsIcon } from "@/components/ui/icons";
import Window, { WindowBody, WindowHead } from "@/components/ui/Window";

// Les filtres d'une catégorie de la Boutique (24/12, demande de Mehdi : que le client trouve facilement ce qu'il cherche), les mêmes
// pour les appareils et les accessoires. Deux places, une seule visible à la fois (shop-filters.css) :
// - PC et tablette couchée : un bloc à gauche, qui suit le défilement ;
// - téléphone et tablette debout : une case par filtre (27/12) ; `more`, les moins utilisés dans une fenêtre (31/12), pour que le
//   produit se voie dès l'arrivée.
// `always` se voit toujours : avec les cases, et au-dessus des produits sur PC.
export default function FilterPanel({
  applied,
  toggle = null,
  fields,
  more,
  always = null,
  block,
  onClear,
}: {
  // Les choix en cours.
  applied: { label: string; budget: boolean; remove: () => void }[];
  // L'interrupteur « En stock uniquement » (26/12) : avec les cases, et en tête du bloc sur PC.
  toggle?: ReactNode;
  // Les cases du téléphone et de la tablette debout.
  fields: ReactNode;
  // La fenêtre « Budget et tri » : le champ sur la ligne d'avant, ses champs, combien sont choisis, et de quoi la fermer (« Voir 12 modèles »).
  // `found` : le nombre de résultats, en face de « En stock ».
  more?: { beside?: ReactNode; fields: ReactNode; chosen: number; action: string; found: string };
  // Un choix toujours visible : l'usage d'un PC, le type d'un accessoire.
  always?: ReactNode;
  // Les champs du bloc de gauche.
  block: ReactNode;
  // Tout effacer ; `null` : rien à effacer.
  onClear: (() => void) | null;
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
        <div className="filter-capsule filters-bar" data-fields="">
          {more ? (
            <>
              {more.beside}
              <div className="filters-row">
                {fields}
                <button type="button" className="filter-trigger filters-more" aria-haspopup="dialog" aria-label={more.chosen > 0 ? `Filtres, budget et tri, ${more.chosen} en cours` : "Filtres, budget et tri"} onClick={() => setOpen(true)}>
                  <SettingsIcon size={16} />
                  Filtres
                  {more.chosen > 0 ? <span className="filters-count">{more.chosen}</span> : null}
                </button>
              </div>
            </>
          ) : (
            fields
          )}
          {always}
          {more && toggle ? <p className="filters-found">{more.found}</p> : null}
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
          <div className="filter-stack">{block}</div>
        </div>

        {more ? (
          <Window open={open} label="Budget et tri" size="sm" onClose={close}>
            <WindowHead title="Budget et tri" onClose={close} />
            <WindowBody>
              <div className="filter-stack">{more.fields}</div>
            </WindowBody>
            <DialogFooter>
              {onClear ? (
                <button type="button" className="btn btn-secondary" onClick={onClear}>
                  Tout effacer
                </button>
              ) : null}
              <button type="button" className="btn btn-primary" onClick={close}>
                {more.action}
              </button>
            </DialogFooter>
          </Window>
        ) : null}
      </div>
    </>
  );
}
