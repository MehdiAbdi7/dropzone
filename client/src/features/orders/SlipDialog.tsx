"use client";

import { useRef, useState, type ReactNode } from "react";

// Un bon (de commande, de réparation) derrière un bouton, dans une fenêtre, sur téléphone comme sur ordinateur (05/12,
// demande de Mehdi) : la page se voit en entier à l'arrivée. Le bon n'est monté que fenêtre ouverte, avec sa copie
// d'impression. L'élément natif <dialog> gère le focus, la touche Échap et le fond.
export default function SlipDialog({ label, buttonLabel, children }: { label: string; buttonLabel: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="btn btn-secondary no-print"
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        {buttonLabel}
      </button>
      <dialog
        ref={dialog}
        aria-label={label}
        onClose={() => setOpen(false)}
        className="m-auto max-h-[92dvh] w-[min(40rem,calc(100vw-1rem))] overflow-y-auto rounded-xl border border-line bg-surface p-4 text-ink backdrop:bg-black/70"
      >
        <form method="dialog" className="no-print mb-2 flex justify-end">
          <button type="submit" className="btn btn-secondary">
            Fermer
          </button>
        </form>
        {open ? children : null}
      </dialog>
    </>
  );
}
