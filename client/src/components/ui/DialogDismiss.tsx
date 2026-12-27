"use client";

import { useEffect } from "react";
import { isOutside } from "./dialogEvents";

// Toucher à côté d'une fenêtre la ferme (27/12, demande de Mehdi). Posé une seule fois, pour toutes les fenêtres du site et du
// back-office. Il fait comme la touche Échap : une fenêtre qui refuse Échap (événement `cancel`) reste ouverte. L'attribut HTML
// `closedby` ferait la même chose, mais Safari ne le connaît pas.
export default function DialogDismiss() {
  useEffect(() => {
    const beside = (event: MouseEvent) => {
      const target = event.target;
      return target instanceof HTMLDialogElement && target.matches(":modal") && isOutside(target.getBoundingClientRect(), { x: event.clientX, y: event.clientY }) ? target : null;
    };
    // Une sélection de texte commencée dans la fenêtre et lâchée à côté ne la ferme pas.
    let pressed: HTMLDialogElement | null = null;
    const press = (event: PointerEvent) => {
      pressed = beside(event);
    };
    const click = (event: MouseEvent) => {
      const dialog = beside(event);
      if (dialog && dialog === pressed && dialog.dispatchEvent(new Event("cancel", { cancelable: true }))) dialog.close();
      pressed = null;
    };
    document.addEventListener("pointerdown", press);
    document.addEventListener("click", click);
    return () => {
      document.removeEventListener("pointerdown", press);
      document.removeEventListener("click", click);
    };
  }, []);
  return null;
}
