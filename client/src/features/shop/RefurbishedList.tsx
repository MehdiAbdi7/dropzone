"use client";

import { useEffect, useMemo, useState } from "react";
import type { Palette } from "@/config/colors";
import type { ProductKind, Variant } from "@/types/api";
import { wrapIndex } from "./colorViewerRules";
import RefurbishedCard from "./RefurbishedCard";
import type { SpecRow } from "./specRows";
import VariantSwitcher from "./VariantSwitcher";

// Les reconditionnés en stock d'un modèle (dans la couleur choisie) : des FLÈCHES pour passer d'un appareil à l'autre (10/12,
// comme les PC et tablettes), et la carte de celui qui est affiché (prix, schéma, caractéristiques, panier), rien d'autre : pas
// de phrase d'explication, seulement des titres (29/11, remarque de Mehdi). Le moins cher est montré au départ, ou celui d'un
// lien (`initialSku`). `onCurrent` est prévenu de l'appareil montré, au départ puis à chaque flèche : la visionneuse montre ses
// photos et sa vidéo sous le téléphone. Un seul appareil : pas de flèches. `specs` : les caractéristiques du modèle, fondues
// dans la carte.
export default function RefurbishedList({
  variants,
  kind,
  palette,
  initialSku,
  onCurrent,
  specs,
}: {
  variants: Variant[];
  kind: ProductKind;
  palette: Palette;
  initialSku?: string;
  onCurrent?: (variant: Variant) => void;
  specs?: SpecRow[];
}) {
  const sorted = useMemo(() => [...variants].sort((a, b) => a.price - b.price), [variants]);
  const [sku, setSku] = useState(() => sorted.find((variant) => variant.sku === initialSku)?.sku ?? sorted[0]?.sku ?? "");
  const index = Math.max(sorted.findIndex((variant) => variant.sku === sku), 0);
  const current = sorted[index];
  // Dépend du SKU seulement : la fonction reçue change à chaque rendu du parent, la relancer bouclerait.
  useEffect(() => {
    if (current) onCurrent?.(current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.sku]);

  if (!current) {
    return null;
  }

  return (
    <div className="viewer-units space-y-4">
      <VariantSwitcher name="Occasion" index={index} count={sorted.length} onStep={(delta) => setSku(sorted[wrapIndex(sorted.length, index, delta)].sku)} />
      {/* `key` : changer d'appareil repart d'une fiche neuve (quantité, défilement). */}
      <RefurbishedCard key={current.sku} variant={current} kind={kind} palette={palette} specs={specs} />
    </div>
  );
}
