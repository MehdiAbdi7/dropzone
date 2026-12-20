"use client";

import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { isOwnCloseEvent } from "./dialogEvents";

// Une fenêtre au centre de l'écran pour modifier une partie de la fiche produit.
// L'élément natif <dialog> (showModal) gère le fond, le focus et la touche Échap.
// Les champs restent dans le <form> de la page : « Terminé » ferme seulement la fenêtre,
// l'enregistrement se fait toujours avec le bouton du bas de la page.
export default function EditDialog({
  open,
  title,
  onClose,
  toolbar,
  closeLabel = "Terminé",
  size = "lg",
  locked = false,
  closeIcon = false,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  // Une zone collée sous le titre, qui ne défile pas avec la liste (recherche, ajout).
  toolbar?: ReactNode;
  // « Annuler » quand la fenêtre a son propre bouton d'envoi (ajout d'un exemplaire).
  closeLabel?: string;
  // « sm » : un petit formulaire (client) ; « md » : un peu plus large (limitations, pièces et défauts de la fiche d'état,
  // 01/12) ; « lg » : une liste ou une fiche large (recherche, reprise).
  size?: "sm" | "md" | "lg";
  // En consultation (04/12) : la fenêtre s'ouvre pour regarder, ses champs et ses boutons sont neutralisés d'un coup.
  // « Terminé » reste actif.
  locked?: boolean;
  // Une croix discrète au lieu du bouton bleu (20/12) : quand la fenêtre a déjà ses boutons en bas, ou ne fait que montrer.
  closeIcon?: boolean;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  // Entrée dans un champ enverrait tout le formulaire : dans la fenêtre, elle ne fait rien
  // (sauf dans une zone de texte, où elle va à la ligne).
  function onKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === "Enter" && event.target instanceof HTMLInputElement) {
      event.preventDefault();
    }
  }

  return (
    <dialog
      ref={dialog}
      onClose={(event) => {
        if (isOwnCloseEvent(event)) onClose();
      }}
      onKeyDown={onKeyDown}
      aria-label={title}
      className={`m-auto max-h-[calc(100dvh-2rem)] ${size === "sm" ? "w-[min(34rem,calc(100vw-1.5rem))]" : size === "md" ? "w-[min(42rem,calc(100vw-1.5rem))]" : "w-[min(64rem,calc(100vw-1.5rem))]"} overflow-y-auto rounded-xl border border-line bg-surface p-0 text-ink backdrop:bg-black/70`}
    >
      <div className="sticky top-0 z-10 border-b border-line border-l-4 border-l-blue bg-surface">
        <div className="flex items-center justify-between gap-3 px-5 py-3">
          <h2 className="min-w-0 truncate text-lg">{title}</h2>
          {closeIcon ? (
            <button
              type="button"
              className="-mr-2 grid size-9 shrink-0 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink"
              aria-label={closeLabel}
              title={closeLabel}
              onClick={onClose}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          ) : (
            <button type="button" className="btn btn-primary btn-small" onClick={onClose}>
              {closeLabel}
            </button>
          )}
        </div>
        {open && toolbar ? <div className="space-y-2 px-5 pb-3">{toolbar}</div> : null}
      </div>
      {/* Le contenu n'est monté que fenêtre ouverte : la page reste légère. */}
      <div className="space-y-4 bg-surface-2/40 p-4 sm:p-5">
        {!open ? null : locked ? (
          <fieldset disabled className="min-w-0 space-y-4">
            {children}
          </fieldset>
        ) : (
          children
        )}
      </div>
    </dialog>
  );
}
