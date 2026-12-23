import { useEffect, useRef, useState } from "react";

type Size = { width: number; height: number };

// La taille d'un élément, en pixels, tenue à jour quand il change (rotation du téléphone, menu qui s'ouvre, fenêtre
// redimensionnée). Sert aux graphiques : un dessin SVG mis à l'échelle réduirait aussi son texte, donc on le dessine
// directement à la taille réelle (1 unité = 1 pixel) et le texte garde sa vraie taille. `fallback` : la taille avant
// la première mesure (rendu sur le serveur).
export function useElementSize<T extends HTMLElement>(fallback: Size) {
  const ref = useRef<T>(null);
  const [size, setSize] = useState(fallback);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width);
      const height = Math.round(entry.contentRect.height);
      // Le même objet quand rien n'a bougé : React ne redessine pas.
      setSize((current) => (current.width === width && current.height === height ? current : { width, height }));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

// La largeur seule, pour un graphique dont la hauteur est fixe.
export function useElementWidth<T extends HTMLElement>(fallback: number) {
  const [ref, { width }] = useElementSize<T>({ width: fallback, height: 0 });
  return [ref, width] as const;
}
