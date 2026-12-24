"use client";

import { useEffect } from "react";
import { scrollBar } from "./scrollBar";

// Une rangée de choix du back-office montre tous ses choix sur une seule ligne (23/12, demande de Mehdi). Le CSS ne sait pas
// dire « rapetisse jusqu'à ce que ça tienne » : on mesure la rangée, et tant qu'elle déborde on la resserre d'un cran
// (`data-fit` de 1 à 3, styles/admin.css : moins d'air, puis un texte un peu plus petit). Seulement si le dernier cran ne
// suffit pas, elle défile de côté.
const ZONES = ".segmented, .chip-scroll, .chip-line";
const TIGHTEST = 3;

const overflows = (zone: HTMLElement) => zone.scrollWidth > zone.clientWidth + 1;

function tighten(zone: HTMLElement) {
  const { scrollLeft } = zone;
  zone.removeAttribute("data-fit");
  // `data-roomy` : des onglets aux noms longs, qui gardent leur air et défilent (24/12, demande de Mehdi : trop collés).
  if ("roomy" in zone.dataset) return;
  for (let level = 1; level <= TIGHTEST && overflows(zone); level++) zone.dataset.fit = String(level);
  zone.scrollLeft = scrollLeft;
}

// Ce qui peut changer la mesure : la place donnée, et ce qui est écrit. Tant que rien ne bouge, on ne remesure pas.
const stateOf = (zone: HTMLElement) => [window.innerWidth, zone.parentElement?.clientWidth, zone.clientWidth, zone.scrollWidth, zone.textContent].join("|");

// Une rangée qui défile quand même doit le montrer (11/12) : l'iPhone cache toute barre de défilement. On en peint une,
// discrète, comme fond de la rangée (styles/components.css, `[data-scroll-x]`). À la souris, celle du navigateur suffit.
function drawBar(zone: HTMLElement) {
  const bar = scrollBar(zone.scrollLeft, zone.scrollWidth, zone.clientWidth);
  zone.toggleAttribute("data-scroll-x", bar !== null);
  if (!bar) return;
  zone.style.setProperty("--bar-x", `${bar.x}px`);
  zone.style.setProperty("--bar-width", `${bar.width}px`);
}

export default function FitChoices() {
  useEffect(() => {
    const touch = window.matchMedia("(hover: none)").matches;
    const measured = new WeakMap<HTMLElement, string>();
    let frame = 0;

    const fitAll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        document.querySelectorAll<HTMLElement>(ZONES).forEach((zone) => {
          // Le bloc autour, et non la rangée seule : resserrée, elle ne grandit pas d'elle-même quand la place revient.
          sizes.observe(zone);
          if (zone.parentElement) sizes.observe(zone.parentElement);
          if (zone.clientWidth === 0 || measured.get(zone) === stateOf(zone)) return;
          tighten(zone);
          if (touch) drawBar(zone);
          measured.set(zone, stateOf(zone));
        });
      });
    };
    const sizes = new ResizeObserver(fitAll);
    const onScroll = (event: Event) => {
      if (event.target instanceof HTMLElement && event.target.matches(ZONES)) drawBar(event.target);
    };

    // Les listes arrivent après le premier affichage (chargement, changement de page) : on les rattrape.
    const content = new MutationObserver(fitAll);
    content.observe(document.body, { childList: true, subtree: true, characterData: true });
    // Le défilement ne remonte pas dans la page : on l'écoute à la descente (`true`).
    if (touch) document.addEventListener("scroll", onScroll, true);
    fitAll();

    return () => {
      cancelAnimationFrame(frame);
      content.disconnect();
      sizes.disconnect();
      document.removeEventListener("scroll", onScroll, true);
    };
  }, []);

  return null;
}
