"use client";

import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { WithFooter } from "@/components/ui/DialogFooter";
import { CloseIcon } from "@/components/ui/icons";
import { isOwnCloseEvent } from "./dialogEvents";

// Une fenêtre au centre de l'écran pour modifier une partie de la fiche produit.
// L'élément natif <dialog> (showModal) gère le fond, le focus et la touche Échap.
// La même règle partout : la croix ferme, en haut ; le bouton bleu fait l'action, en bas. Les champs restent dans le
// <form> de la page : le bouton `done` ferme seulement la fenêtre, l'enregistrement a son propre bouton.
export default function EditDialog({
  open,
  title,
  onClose,
  toolbar,
  closeLabel = "Fermer",
  done,
  size = "lg",
  locked = false,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  // Une zone collée sous le titre, qui ne défile pas avec la liste (recherche, ajout).
  toolbar?: ReactNode;
  // Le nom lu de la croix : « Annuler » quand fermer abandonne la saisie.
  closeLabel?: string;
  // Le libellé du bouton bleu du bas (« Terminé ») : seulement quand la fenêtre remplit une saisie gardée par la page.
  done?: string;
  // « sm » : un petit formulaire (client) ; « md » : un peu plus large (limitations, pièces et défauts de la fiche d'état,
  // 01/12) ; « lg » : une liste ou une fiche large (recherche, reprise).
  size?: "sm" | "md" | "lg";
  // En consultation (04/12) : la fenêtre s'ouvre pour regarder, ses champs et ses boutons sont neutralisés d'un coup.
  // La croix et le bouton du bas restent actifs.
  locked?: boolean;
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
          <button type="button" className="icon-btn -mr-2 shrink-0" aria-label={closeLabel} title={closeLabel} onClick={onClose}>
            <CloseIcon />
          </button>
        </div>
        {open && toolbar ? <div className="space-y-2 px-5 pb-3">{toolbar}</div> : null}
      </div>
      <WithFooter
        inline={locked}
        end={
          open && done ? (
            <button type="button" className="btn btn-primary" onClick={onClose}>
              {done}
            </button>
          ) : null
        }
      >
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
      </WithFooter>
    </dialog>
  );
}
