"use client";

import { useEffect } from "react";
import { scrollBar } from "./scrollBar";

// Au back-office, sur un écran tactile, rien ne dit qu'une rangée de choix défile de côté (11/12, demande de Mehdi) : l'iPhone cache toute barre de
// défilement. On en peint donc une, discrète, comme fond de la zone elle-même (styles/components.css, `[data-scroll-x]`) :
// elle ne bouge pas avec le contenu, marche dans les fenêtres et ne demande rien aux écrans. À la souris, la barre du
// navigateur suffit.
// `.scroll-hint` : toute autre zone qui glisse de côté, comme les catégories de Stock (12/12).
const ZONES = ".segmented, .chip-scroll, .chip-line, .scroll-hint";

export default function ScrollHints() {
  useEffect(() => {
    if (!window.matchMedia("(hover: none)").matches) return;

    const draw = (zone: HTMLElement) => {
      const bar = scrollBar(zone.scrollLeft, zone.scrollWidth, zone.clientWidth);
      zone.toggleAttribute("data-scroll-x", bar !== null);
      if (!bar) return;
      zone.style.setProperty("--bar-x", `${bar.x}px`);
      zone.style.setProperty("--bar-width", `${bar.width}px`);
    };

    const sizes = new ResizeObserver((entries) => entries.forEach((entry) => draw(entry.target as HTMLElement)));
    let frame = 0;
    const drawAll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        document.querySelectorAll<HTMLElement>(ZONES).forEach((zone) => {
          sizes.observe(zone);
          draw(zone);
        });
      });
    };
    const onScroll = (event: Event) => {
      if (event.target instanceof HTMLElement && event.target.matches(ZONES)) draw(event.target);
    };

    // Les listes arrivent après le premier affichage (chargement, changement de page) : on les rattrape.
    const content = new MutationObserver(drawAll);
    content.observe(document.body, { childList: true, subtree: true, characterData: true });
    // Le défilement ne remonte pas dans la page : on l'écoute à la descente (`true`).
    document.addEventListener("scroll", onScroll, true);
    drawAll();

    return () => {
      cancelAnimationFrame(frame);
      content.disconnect();
      sizes.disconnect();
      document.removeEventListener("scroll", onScroll, true);
    };
  }, []);

  return null;
}
