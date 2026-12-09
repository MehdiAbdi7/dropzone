// Une image qui n'a pas pu charger (réseau coupé) ne se recharge jamais d'elle-même quand le réseau revient : le logo de la barre
// du haut restait vide jusqu'à l'actualisation de la page, ce qui est impossible dans l'application installée (pas de bouton).
// Au retour du réseau, on redonne à chaque image cassée son adresse pour que le navigateur la redemande.
export function retryBrokenImages(): void {
  for (const image of document.images) {
    if (!image.complete || image.naturalWidth > 0) continue;
    const src = image.getAttribute("src");
    const srcset = image.getAttribute("srcset");
    image.removeAttribute("srcset");
    image.removeAttribute("src");
    if (srcset) image.setAttribute("srcset", srcset);
    if (src) image.setAttribute("src", src);
  }
}
