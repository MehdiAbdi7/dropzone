import { useEffect, type RefObject } from "react";

// L'air laissé sous l'affiche, en bas de la fenêtre.
const BOTTOM_AIR = 16;
// Les bornes de la photo : jamais plus petite que lisible, jamais plus grande que le maximum d'avant.
const MIN_PHOTO = 64;
const MAX_PHOTO = 160;

// L'affiche entière dans la fenêtre, sur ordinateur et tablette (06/12, demande de Mehdi). Le CSS donne une première
// hauteur de photo d'après la hauteur de l'écran (--photo-h dans series-posters.css), mais il ne peut pas savoir sur
// combien de lignes passent les caractéristiques : ça dépend de la largeur des colonnes. Ici on mesure pour de vrai :
// si le bas de l'affiche dépasse la fenêtre, la photo rétrécit d'autant ; s'il reste de la place, elle grandit, entre
// 64 et 160 px. Seule la photo change : le texte garde sa taille.
// Rien sur téléphone : les tailles y sont fixes exprès, pour que rien ne bouge sous le doigt quand la barre d'adresse
// se replie (--screen-fit).
export function usePosterFit(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const poster = ref.current?.closest<HTMLElement>(".poster");
    const photo = poster?.querySelector<HTMLElement>(".poster-photo");
    if (!poster || !photo) {
      return;
    }
    const desktop = window.matchMedia("(min-width: 768px)");

    function fit() {
      if (!poster || !photo) {
        return;
      }
      // On repart de la hauteur du CSS à chaque mesure : après un agrandissement de la fenêtre, la photo peut regrandir.
      poster.style.removeProperty("--photo-h");
      // Rien à mesurer tant que la page n'est pas affichée (onglet caché, animation d'arrivée) : la photo fait 0 px.
      if (!desktop.matches || photo.offsetHeight === 0) {
        return;
      }
      // Le bas de l'affiche dans la page (et non dans la fenêtre) : juste même si la page a déjà défilé.
      const bottom = poster.getBoundingClientRect().bottom + window.scrollY;
      const spare = window.innerHeight - BOTTOM_AIR - bottom;
      const height = Math.min(MAX_PHOTO, Math.max(MIN_PHOTO, photo.offsetHeight + spare));
      poster.style.setProperty("--photo-h", `${Math.round(height)}px`);
    }

    // On remesure quand la fenêtre change de taille, et quand l'affiche elle-même change de taille : polices chargées (le
    // texte passe sur plus ou moins de lignes), page qui devient visible. Le ResizeObserver se calme tout seul : après
    // l'ajustement, l'affiche garde la même taille, il ne se redéclenche pas. `requestAnimationFrame` : changer la taille de
    // l'affiche PENDANT l'appel de l'observateur ferait signaler une boucle par le navigateur ; on le fait juste après.
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    });
    observer.observe(poster);
    window.addEventListener("resize", fit);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [ref]);
}
