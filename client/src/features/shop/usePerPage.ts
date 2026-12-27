import { useSyncExternalStore } from "react";
import { PER_PAGE, PER_PAGE_TOUCH } from "./results";

// La même largeur que la mise en page de téléphone et de tablette (shop-filters.css).
const TOUCH = "(max-width: 1023px), (orientation: portrait)";
const watch = (onChange: () => void) => {
  const media = window.matchMedia(TOUCH);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};

// Combien de produits par page sur cet écran. Le serveur ne le connaît pas : il en écrit 4, et la dernière rangée d'un téléphone
// arrive ensuite, sous l'écran, sans rien déplacer.
export const usePerPage = () =>
  useSyncExternalStore(
    watch,
    () => (window.matchMedia(TOUCH).matches ? PER_PAGE_TOUCH : PER_PAGE),
    () => PER_PAGE,
  );
