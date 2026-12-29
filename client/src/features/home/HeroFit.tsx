"use client";

import { useLayoutEffect } from "react";

// Le hero mobile se cale sur --view-h, la fenêtre mesurée à l'ouverture du site (ScreenFitScript). En naviguant d'une page à
// l'autre, rien n'est rechargé : si les barres du navigateur sont parties depuis, le hero gardait l'ancienne hauteur et
// laissait un vide en bas (27/12, remarque de Mehdi). On remesure donc à chaque arrivée sur l'accueil. Pas pendant le
// défilement : les affiches grandiraient sous le doigt (25/11).
export default function HeroFit() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const measure = () => {
      if (!innerHeight) return;
      root.style.setProperty("--view-h", String(innerHeight));
      // Un petit téléphone seulement : une tablette en hauteur a la place du sous-titre.
      root.toggleAttribute("data-short-screen", innerWidth < 640 && innerHeight < 1.6 * innerWidth);
    };
    measure();
    // Retour par le bouton du navigateur depuis un autre site : la page revient telle qu'elle était.
    addEventListener("pageshow", measure);
    return () => removeEventListener("pageshow", measure);
  }, []);
  return null;
}
