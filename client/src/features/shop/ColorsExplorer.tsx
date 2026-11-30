"use client";

import { useState } from "react";
import type { Palette } from "@/config/colors";
import type { ProductDetail } from "@/types/api";
import ColorViewer from "./ColorViewer";
import type { JourneyCondition } from "./journey";
import ProductFacts from "./ProductFacts";
import type { ViewerParams } from "./colorViewerRules";

// La visionneuse de couleurs et la description du produit, liées par un seul fait : quand les offres sont ouvertes, la carte de
// l'appareil montre déjà les caractéristiques (29/11, fusion demandée par Mehdi), donc le tableau de la page se cache pour ne pas
// les répéter. Sans offres ouvertes (on regarde les couleurs), il reste.
export default function ColorsExplorer({ product, palette, params }: { product: ProductDetail; palette: Palette; params: ViewerParams }) {
  const [offers, setOffers] = useState<JourneyCondition | null>(null);
  return (
    <>
      <ColorViewer product={product} palette={palette} params={params} onOffersChange={setOffers} />
      <ProductFacts product={product} descriptionMobileOnly withSpecs={offers === null} />
    </>
  );
}
