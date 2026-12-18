"use client";

import { useState } from "react";
import type { Palette } from "@/config/colors";
import type { ProductDetail } from "@/types/api";
import ColorViewer from "./ColorViewer";
import type { JourneyCondition } from "./journey";
import ProductFacts from "./ProductFacts";
import { ProductJourney } from "./ProductJourney";
import type { ViewerParams } from "./colorViewerRules";
import { startDeck } from "./variantViewerRules";

// La visionneuse de couleurs et la description du produit, liées par un seul fait : quand les offres sont ouvertes, la carte de
// l'appareil montre déjà toutes les caractéristiques (05/12), donc le tableau de la page disparaît. Sans offres ouvertes (on
// regarde les couleurs), il est sous la visionneuse.
export default function ColorsExplorer({ product, palette, params }: { product: ProductDetail; palette: Palette; params: ViewerParams }) {
  const [offers, setOffers] = useState<JourneyCondition | null>(null);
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
        onOffersChange={(next, color) => {
          setOffers(next);
          setChosenColor(color);
        }}
      />
      <ProductFacts product={product} descriptionMobileOnly withSpecs={offers === null} />
    </>
  );
}
