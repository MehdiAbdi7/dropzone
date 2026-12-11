"use client";

import type { Palette } from "@/config/colors";
import type { ProductDetail, Variant } from "@/types/api";
import { offerVariants } from "./colorViewerRules";
import type { JourneyCondition } from "./journey";
import NewPicker from "./NewPicker";
import RefurbishedList from "./RefurbishedList";
import { modelSpecs } from "./specRows";

// Les offres d'une couleur dans la visionneuse (25/11, demande de Mehdi) : ce que montraient les pages
// Neuf et Occasion après le clic sur « Voir les offres », mais à droite du téléphone, sans changer de page.
// Un neuf : le choix de stockage, le prix et le bouton panier (NewPicker). Une occasion : la liste des
// appareils, une radiographie chacun (RefurbishedList). « Changer de couleur » rend la main à la visionneuse.
// Depuis le 26/11, la variante choisie (le stockage d'un neuf, l'appareil d'une occasion) remonte à la visionneuse
// (`onShow`) : ce sont ses photos et sa vidéo qui s'affichent sous le téléphone. `shownReference` : celle qui est montrée.
export default function ViewerOffers({
  product,
  colorName,
  condition,
  palette,
  shownReference,
  onShow,
  onBack,
}: {
  product: ProductDetail;
  colorName: string;
  condition: JourneyCondition;
  palette: Palette;
  shownReference: string | null;
  onShow: (variant: Variant) => void;
  onBack: () => void;
}) {
  const variants = offerVariants(product, colorName, condition);
  // Les caractéristiques du modèle, fondues dans la carte de l'appareil (le tableau de la page se cache alors, voir ColorsExplorer).
  const specs = modelSpecs(product, condition === "new");
  return (
    <div className="viewer-offers">
      <button type="button" className="viewer-back" onClick={onBack}>
        ← Changer de couleur
      </button>
      {condition === "new" ? (
        <NewPicker variants={variants} modelVariants={product.variants} kind={product.category.kind} palette={palette} colorChosen initialReference={shownReference ?? undefined} onCurrent={onShow} specs={specs} />
      ) : (
        <RefurbishedList variants={variants} kind={product.category.kind} palette={palette} initialReference={shownReference ?? undefined} onCurrent={onShow} specs={specs} />
      )}
    </div>
  );
}
