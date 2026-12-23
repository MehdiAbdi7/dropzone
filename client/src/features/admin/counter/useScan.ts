"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { NO_SCAN, scanKey } from "./scan";

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

const isField = (target: EventTarget | null): target is Field =>
  target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement;

// Rend au champ la valeur qu'il avait avant le scan. Le passage par le « setter » du navigateur est nécessaire pour que
// React voie le changement : une simple affectation `field.value = …` est ignorée par `onChange`.
function restore({ field, value }: { field: Field; value: string }) {
  if (field.value === value) return;
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value")!.set!.call(field, value);
  field.dispatchEvent(new Event(field instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
}

// Écoute la douchette partout sur l'écran.
export function useScan(onScan: (codes: string[]) => void) {
  const scan = useRef(NO_SCAN);
  // Le champ où le curseur se trouvait quand le code a commencé : la douchette y écrit comme dans n'importe quel champ.
  const before = useRef<{ field: Field; value: string } | null>(null);
  const scanned = useEffectEvent(onScan);
  useEffect(() => {
    function listen(event: KeyboardEvent) {
      // Un raccourci, ou une touche restée enfoncée (elle se répète aussi vite qu'une douchette) : ce n'est pas un scan.
      if (event.ctrlKey || event.metaKey || event.repeat) {
        scan.current = NO_SCAN;
        return;
      }
      const read = scanKey(scan.current, event.key, event.code, event.timeStamp);
      // Premier caractère d'un code : l'écouteur passe AVANT que la lettre n'entre dans le champ.
      if (event.key.length === 1 && read.scan.physical.length <= 1 && read.scan.typed.length === 1) {
        before.current = isField(event.target) ? { field: event.target, value: event.target.value } : null;
      }
      scan.current = read.scan;
      if (!read.codes) return;
      // Sinon « Entrée » activerait le bouton resté sélectionné, ou enverrait le formulaire.
      event.preventDefault();
      event.stopPropagation();
      if (before.current) restore(before.current);
      before.current = null;
      scanned(read.codes);
    }
    // `true` : avant les champs de la page, pour que leur propre « Entrée » ne parte pas sur un scan.
    window.addEventListener("keydown", listen, true);
    return () => window.removeEventListener("keydown", listen, true);
  }, []);
}
