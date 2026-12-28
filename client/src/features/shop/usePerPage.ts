import { useSyncExternalStore } from "react";
import { PER_PAGE, PER_PAGE_PHONE, PER_PAGE_TOUCH } from "./results";

// La même largeur que la mise en page de téléphone et de tablette (shop-filters.css).
const TOUCH = "(max-width: 1023px), (orientation: portrait)";
// En dessous, deux colonnes ; à partir de là, trois.
const PHONE = "(max-width: 767px)";
const watch = (onChange: () => void) => {
  const medias = [TOUCH, PHONE].map((query) => window.matchMedia(query));
  medias.forEach((media) => media.addEventListener("change", onChange));
  return () => medias.forEach((media) => media.removeEventListener("change", onChange));
};

// Combien de produits par page sur cet écran. Le serveur ne le connaît pas : il en écrit 4, et la dernière rangée d'un téléphone
// arrive ensuite, sous l'écran, sans rien déplacer.
export const usePerPage = () =>
  useSyncExternalStore(
    watch,
    () => (window.matchMedia(PHONE).matches ? PER_PAGE_PHONE : window.matchMedia(TOUCH).matches ? PER_PAGE_TOUCH : PER_PAGE),
    () => PER_PAGE,
  );
