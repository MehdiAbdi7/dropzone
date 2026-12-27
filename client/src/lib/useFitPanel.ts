import { type RefObject, useLayoutEffect } from "react";

// L'onglet affiché tient toujours dans sa case, sans défiler (27/12, demande de Mehdi) : un PC a bien plus à dire qu'un
// téléphone, donc la taille se règle sur le contenu mesuré et pas seulement sur la hauteur de l'écran. Deux essais, du plus
// discret au plus fort : le même dessin un peu plus petit (`zoom`), sinon les blancs serrés (`data-tight`, card-tabs.css)
// et le zoom qu'il faut.
// Sous MIN_ZOOM le texte ne se lirait plus : la case défile, en dernier recours.
const SOFT_ZOOM = 0.88;
const MIN_ZOOM = 0.6;
// Seulement sur ordinateur, là où la fiche a une hauteur limitée (les mêmes bornes que card-tabs.css).
const LIMITED = "(min-width: 1024px) and (orientation: landscape)";

// Le plus grand zoom qui tient entre `min` et 1, par moitiés successives (en rapetissant, le texte passe moins à la ligne).
// Faux quand même `min` déborde encore : le zoom reste alors à `min`.
function shrink(panel: HTMLElement, fits: () => boolean, min: number): boolean {
  panel.style.zoom = String(min);
  if (!fits()) return false;
  let low = min;
  let high = 1;
  for (let step = 0; step < 6; step += 1) {
    const middle = (low + high) / 2;
    panel.style.zoom = String(middle);
    if (fits()) low = middle;
    else high = middle;
  }
  panel.style.zoom = String(low);
  return true;
}

function fit(box: HTMLElement) {
  const panel = box.querySelector<HTMLElement>(":scope > [data-shown]");
  if (!panel) return;
  panel.style.zoom = "";
  box.removeAttribute("data-tight");
  // Exactement ce qui fait apparaître une barre de défilement.
  const fits = () => box.scrollHeight <= box.clientHeight;
  if (!window.matchMedia(LIMITED).matches || fits() || shrink(panel, fits, SOFT_ZOOM)) return;
  box.setAttribute("data-tight", "");
  panel.style.zoom = "";
  if (!fits()) shrink(panel, fits, MIN_ZOOM);
}

export function useFitPanel(boxRef: RefObject<HTMLElement | null>) {
  // Après chaque rendu : un autre onglet, un autre stockage, une autre couleur changent le contenu.
  useLayoutEffect(() => {
    if (boxRef.current) fit(boxRef.current);
  });
  // Et quand la case change de taille (fenêtre redimensionnée), que les polices arrivent, ou qu'un onglet change son propre
  // contenu sans que la fiche se redessine (une autre résolution, un autre usage).
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(() => fit(box));
    observer.observe(box);
    // `fit` ne touche qu'à des attributs, qui ne sont pas surveillés : pas de boucle.
    const content = new MutationObserver(() => fit(box));
    content.observe(box, { childList: true, subtree: true, characterData: true });
    void document.fonts?.ready.then(() => fit(box));
    return () => {
      observer.disconnect();
      content.disconnect();
    };
  }, [boxRef]);
}
