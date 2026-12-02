"use client";

import { useState } from "react";
import type { Palette } from "@/config/colors";
import type { ProductDetail } from "@/types/api";
import ColorViewer from "./ColorViewer";
import type { JourneyCondition } from "./journey";
import ProductFacts from "./ProductFacts";
import { ProductJourney } from "./ProductJourney";
import type { ViewerParams } from "./colorViewerRules";

// La visionneuse de couleurs et la description du produit, liées par un seul fait : quand les offres sont ouvertes, la carte de
// l'appareil montre déjà les caractéristiques sur téléphone (29/11, fusion demandée par Mehdi), donc le tableau de la page s'y
// cache ; sur ordinateur, il reste dessous, pleine largeur sur deux colonnes (voir ProductFacts). Sans offres ouvertes (on
// regarde les couleurs), il reste partout.
export default function ColorsExplorer({ product, palette, params }: { product: ProductDetail; palette: Palette; params: ViewerParams }) {
  const [offers, setOffers] = useState<JourneyCondition | null>(null);
  const [chosenColor, setChosenColor] = useState<string | null>(null);
  return (
    <>
      {/* Étape « Couleur et offres » du parcours : ici et pas dans la page, car elle suit ce que montre la visionneuse (02/12). */}
      <ProductJourney product={product} current="color" condition={null} color={null} choice={chosenColor} />
      <ColorViewer
        product={product}
        palette={palette}
        params={params}
        onOffersChange={(next, color) => {
          setOffers(next);
          setChosenColor(color);
        }}
      />
      <ProductFacts product={product} descriptionMobileOnly specsDesktopOnly={offers !== null} />
    </>
  );
}
