"use client";

import { useId, useRef, type ReactNode } from "react";
import { AlertIcon, CheckIcon } from "@/components/ui/icons";

// Une confirmation avant une action qui ne se défait pas (supprimer, annuler), avec le même cadre que les autres fenêtres
// (styles/admin-windows.css). « Revenir » et non « Annuler » : à côté de « Annuler la commande », on ne saurait pas lequel fait
// quoi. L'élément natif <dialog> gère seul le focus, la touche Échap et le fond.
export default function ConfirmDialog({
  trigger,
  triggerLabel,
  title,
  children,
  confirmLabel,
  onConfirm,
  triggerClassName = "btn btn-danger",
  positive = false,
}: {
  trigger: ReactNode;
  // Le nom lu par les lecteurs d'écran quand le bouton n'est qu'une icône.
  triggerLabel?: string;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  triggerClassName?: string;
  // On confirme un oui (accepter un devis, une avance reçue) et non une suppression : en bleu au lieu de rouge.
  positive?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Un id par boîte : une liste peut en avoir plusieurs (un « Supprimer » par accessoire).
  const titleId = useId();

  return (
    <>
      <button type="button" className={triggerClassName} aria-label={triggerLabel} onClick={() => dialog.current?.showModal()}>
        {trigger}
      </button>
      <dialog ref={dialog} aria-labelledby={titleId} className="window" data-size="xs" data-kind={positive ? "ok" : "danger"}>
        <span className="neon-tube window-tube" aria-hidden="true" />
        <div className="window-body text-center">
          <span className="confirm-icon">{positive ? <CheckIcon size={26} /> : <AlertIcon size={26} />}</span>
          <h2 id={titleId} className="window-title">
            {title}
          </h2>
          <div className="text-sm text-ink-muted">{children}</div>
        </div>
        <form method="dialog" className="dialog-footer confirm-buttons">
          <button type="submit" className="btn btn-secondary">
            Revenir
          </button>
          <button type="submit" className={positive ? "btn btn-primary" : "btn btn-danger-solid"} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </form>
      </dialog>
    </>
  );
}
