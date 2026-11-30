"use client";

import { useEffect, useMemo, useState } from "react";
import type { Palette } from "@/config/colors";
import type { ProductKind, Variant } from "@/types/api";
import RefurbishedCard from "./RefurbishedCard";
import { occasionName } from "./refurbishedUnits";
import type { SpecRow } from "./specRows";

// Les reconditionnés en stock d'un modèle (dans la couleur choisie) : une LISTE DÉROULANTE (« Occasion 1, 2… ») pour choisir
// l'appareil, et la carte de celui qui est choisi (prix, schéma, caractéristiques, panier), rien d'autre : pas de phrase
// d'explication, seulement des titres (29/11, remarque de Mehdi). Le moins cher est choisi au départ, ou celui d'un lien
// (`initialSku`). `onCurrent` est prévenu de l'appareil choisi, au départ puis à chaque choix : la visionneuse montre ses photos
// et sa vidéo sous le téléphone. Un seul appareil : pas de liste, il est déjà choisi. `specs` : les caractéristiques du modèle,
// fondues dans la carte.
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
  const current = sorted.find((variant) => variant.sku === sku) ?? sorted[0];
  // Dépend du SKU seulement : la fonction reçue change à chaque rendu du parent, la relancer bouclerait.
  useEffect(() => {
    if (current) onCurrent?.(current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.sku]);

  if (!current) {
    return null;
  }

  return (
    <div className="space-y-4">
      {sorted.length > 1 ? (
        <label className="block space-y-1">
          <span className="label">Occasion</span>
          <select className="input" value={current.sku} onChange={(event) => setSku(event.target.value)}>
            {sorted.map((variant, rank) => (
              <option key={variant.sku} value={variant.sku}>
                {occasionName(rank)}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {/* `key` : changer d'appareil repart d'une fiche neuve (quantité, défilement). */}
      <RefurbishedCard key={current.sku} variant={current} kind={kind} palette={palette} specs={specs} />
    </div>
  );
}
