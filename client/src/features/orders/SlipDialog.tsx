"use client";

import { useState, type ReactNode } from "react";
import Window, { WindowBody, WindowHead } from "@/components/ui/Window";

// Un bon (de commande, de réparation) derrière un bouton, dans une fenêtre, sur téléphone comme sur ordinateur (05/12,
// demande de Mehdi) : la page se voit en entier à l'arrivée. Le bon n'est monté que fenêtre ouverte, avec sa copie
// d'impression.
export default function SlipDialog({ label, buttonLabel, children }: { label: string; buttonLabel: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-secondary no-print" onClick={() => setOpen(true)}>
        {buttonLabel}
      </button>
      <Window open={open} label={label} size="md" onClose={() => setOpen(false)}>
        <WindowHead title={label} onClose={() => setOpen(false)} />
        <WindowBody>{children}</WindowBody>
      </Window>
    </>
  );
}
