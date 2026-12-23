"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

// Le bas fixe d'une fenêtre : son bouton principal reste sous le doigt, sans défiler. La fenêtre entoure son contenu
// de <WithFooter> ; à l'intérieur, <DialogFooter> envoie ses boutons dans ce bas. C'est un « portail » React : le
// bouton reste écrit à sa place dans le code (et garde son état), seul son affichage est déplacé. Hors d'une fenêtre,
// il reste où il est. Un bouton d'envoi déplacé sort de son <form> dans la page : il faut lui donner `form="…"`.
const Slot = createContext<HTMLElement | null>(null);

// `inline` : les boutons restent dans le contenu. Pour une fenêtre en consultation, dont le contenu est neutralisé d'un
// coup (<fieldset disabled>) : déplacés dans le bas, ils redeviendraient cliquables.
export function WithFooter({ children, end, inline = false }: { children: ReactNode; end?: ReactNode; inline?: boolean }) {
  // Un état et non un `ref` : quand l'emplacement apparaît, les boutons doivent se redessiner dedans.
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  return (
    <Slot.Provider value={inline ? null : slot}>
      {children}
      <div ref={setSlot} className="dialog-footer">
        {end}
      </div>
    </Slot.Provider>
  );
}

export function DialogFooter({ children }: { children: ReactNode }) {
  const slot = useContext(Slot);
  return slot ? createPortal(children, slot) : children;
}
