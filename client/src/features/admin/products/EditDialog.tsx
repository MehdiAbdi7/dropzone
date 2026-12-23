"use client";

import type { KeyboardEvent, ReactNode } from "react";
import Window, { WindowBody, WindowHead } from "@/features/admin/ui/Window";

// La fenêtre ordinaire du back-office : un titre, un contenu, un bouton bleu en bas (le cadre : ui/Window.tsx).
// Les champs restent dans le <form> de la page : le bouton `done` ferme seulement la fenêtre, l'enregistrement a son propre
// bouton.
export default function EditDialog({
  open,
  title,
  sub,
  onClose,
  toolbar,
  closeLabel,
  done,
  size,
  locked = false,
  children,
}: {
  open: boolean;
  title: string;
  // Sous le titre : le produit ou la personne dont il s'agit.
  sub?: ReactNode;
  onClose: () => void;
  // Une zone collée sous le titre, qui ne défile pas avec la liste (recherche, ajout).
  toolbar?: ReactNode;
  closeLabel?: string;
  // Le libellé du bouton bleu du bas (« Terminé ») : seulement quand la fenêtre remplit une saisie gardée par la page.
  done?: string;
  size?: "sm" | "md" | "lg";
  // En consultation (04/12) : la fenêtre s'ouvre pour regarder, ses champs et ses boutons sont neutralisés d'un coup.
  // La croix et le bouton du bas restent actifs.
  locked?: boolean;
  children: ReactNode;
}) {
  // Entrée dans un champ enverrait tout le formulaire : dans la fenêtre, elle ne fait rien
  // (sauf dans une zone de texte, où elle va à la ligne).
  function onKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === "Enter" && event.target instanceof HTMLInputElement) {
      event.preventDefault();
    }
  }

  return (
    <Window
      open={open}
      label={title}
      size={size}
      onClose={onClose}
      onKeyDown={onKeyDown}
      inlineFooter={locked}
      end={
        done ? (
          <button type="button" className="btn btn-primary" onClick={onClose}>
            {done}
          </button>
        ) : null
      }
    >
      <WindowHead title={title} sub={sub} closeLabel={closeLabel} onClose={onClose}>
        {toolbar}
      </WindowHead>
      <WindowBody>
        {locked ? (
          <fieldset disabled className="min-w-0 space-y-4">
            {children}
          </fieldset>
        ) : (
          children
        )}
      </WindowBody>
    </Window>
  );
}
