"use client";

import type { Palette } from "@/config/colors";
import type { ProductDetail, Variant } from "@/types/api";
import { offerVariants } from "./colorViewerRules";
import type { JourneyCondition } from "./journey";
import NewPicker from "./NewPicker";
import RefurbishedList from "./RefurbishedList";
import { modelSpecs } from "./specRows";

// Les offres d'une couleur dans la visionneuse (25/11, demande de Mehdi) : ce que montraient les pages
// Neuf et Occasion, mais à côté du téléphone, sans changer de page.
// Un neuf : le choix de stockage, le prix et le bouton panier (NewPicker). Une occasion : la liste des
// appareils, une radiographie chacun (RefurbishedList). Changer de couleur : les ronds
// sous la photo (ColorViewer).
// Depuis le 26/11, la variante choisie (le stockage d'un neuf, l'appareil d'une occasion) remonte à la visionneuse
// (`onShow`) : ce sont ses photos et sa vidéo qui s'affichent sous le téléphone. `shownReference` : celle qui est montrée.
export default function ViewerOffers({
  product,
  colorName,
  condition,
  palette,
  shownReference,
  onShow,
}: {
  product: ProductDetail;
  colorName: string;
  condition: JourneyCondition;
  palette: Palette;
  shownReference: string | null;
  onShow: (variant: Variant) => void;
}) {
  const variants = offerVariants(product, colorName, condition);
  // Les caractéristiques du modèle, fondues dans la carte de l'appareil (le tableau de la page se cache alors, voir ColorsExplorer).
  const specs = modelSpecs(product, condition === "new");
  return (
    <div className="viewer-offers">
      {condition === "new" ? (
        <NewPicker variants={variants} modelVariants={product.variants} kind={product.category.kind} palette={palette} colorChosen hideDeal initialReference={shownReference ?? undefined} onCurrent={onShow} specs={specs} />
      ) : (
        <RefurbishedList hideDeal variants={variants} kind={product.category.kind} palette={palette} initialReference={shownReference ?? undefined} onCurrent={onShow} specs={specs} />
      )}
    </div>
  );
}
