"use client";

import { useState } from "react";
import type { Palette } from "@/config/colors";
import type { ProductDetail } from "@/types/api";
import ColorViewer from "./ColorViewer";
import ProductFacts from "./ProductFacts";
import { ProductJourney } from "./ProductJourney";
import type { ViewerParams } from "./colorViewerRules";
import { startDeck } from "./variantViewerRules";

// La visionneuse de couleurs et la description du produit. Pas de tableau des caractéristiques sous la visionneuse : la fiche les
// montre déjà, que la couleur soit en stock (05/12) ou épuisée (23/12).
export default function ColorsExplorer({ product, palette, params }: { product: ProductDetail; palette: Palette; params: ViewerParams }) {
  const [chosenColor, setChosenColor] = useState<string | null>(null);
  // Neuf ou Occasion est choisi avant cette page (18/12) : l'état est celui de l'adresse, il ne change plus ici.
  const condition = startDeck(product.variants, params).condition;
  return (
    <>
      {/* Étape « Couleur et offres » du parcours : ici et pas dans la page, car elle suit ce que montre la visionneuse (02/12). */}
      <ProductJourney product={product} current="color" condition={condition} color={null} choice={chosenColor} />
      <ColorViewer
        product={product}
        palette={palette}
        params={params}
        condition={condition}
        onColorChange={setChosenColor}
      />
      <ProductFacts product={product} condition={condition} withSpecs={false} />
    </>
  );
}
