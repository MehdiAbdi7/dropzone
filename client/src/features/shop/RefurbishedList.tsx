"use client";

import { useEffect, useMemo, useState } from "react";
import type { Palette } from "@/config/colors";
import type { ProductKind, Variant } from "@/types/api";
import { inBudget } from "./budget";
import { ChoiceChip, ChoiceRow } from "./ChoiceRow";
import { groupByOrigin } from "./originChoice";
import RefurbishedCard from "./RefurbishedCard";
import type { SpecRow } from "./specRows";
import UnitPicker from "./UnitPicker";
import { useBudget } from "./useBudget";

// Les reconditionnés en stock d'un modèle (dans la couleur choisie) : des puces pour passer d'un appareil à l'autre (24/12, comme le
// stockage d'un neuf), dans la carte de celui qui est affiché (prix, schéma, caractéristiques, panier), rien d'autre : pas
// de phrase d'explication, seulement des titres (29/11, remarque de Mehdi). Le moins cher est montré au départ, ou celui d'un
// lien (`initialReference`). `onCurrent` est prévenu de l'appareil montré, au départ puis à chaque choix : la visionneuse montre ses
// photos et sa vidéo sous le téléphone. Un seul appareil : la puce de son stockage reste, comme sur un neuf. `specs` : les caractéristiques du modèle, fondues
// dans la carte.
export default function RefurbishedList({
  variants,
  kind,
  palette,
  initialReference,
  onCurrent,
  specs,
  hideDeal = false,
}: {
  variants: Variant[];
  kind: ProductKind;
  palette: Palette;
  initialReference?: string;
  onCurrent?: (variant: Variant) => void;
  specs?: SpecRow[];
  hideDeal?: boolean;
}) {
  const sorted = useMemo(() => [...variants].sort((a, b) => a.price - b.price), [variants]);
  const budget = useBudget();
  // Au départ : celui du lien, sinon le moins cher qui rentre dans le budget.
  const [reference, setReference] = useState(
    () => (sorted.find((variant) => variant.reference === initialReference) ?? sorted.find((variant) => budget && inBudget(variant.price, budget)) ?? sorted[0])?.reference ?? "",
  );
  // Les mêmes appareils venus de plusieurs pays font un seul choix, et leur pays se choisit en puces.
  const groups = useMemo(() => groupByOrigin(sorted), [sorted]);
  const index = Math.max(groups.findIndex((group) => group.some((variant) => variant.reference === reference)), 0);
  const origins = groups[index] ?? [];
  const current = origins.find((variant) => variant.reference === reference) ?? origins[0];
  // Dépend de la référence seulement : la fonction reçue change à chaque rendu du parent, la relancer bouclerait.
  useEffect(() => {
    if (current) onCurrent?.(current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.reference]);

  if (!current) {
    return null;
  }

  return (
    <div className="viewer-units">
      <RefurbishedCard
        variant={current}
        kind={kind}
        palette={palette}
        specs={specs}
        hideDeal={hideDeal}
        options={
          groups.length > 1 || origins.length > 1 || current.options.Stockage ? (
            <>
              {groups.length > 1 || current.options.Stockage ? (
                // Changer d'appareil garde le pays choisi, s'il l'a.
                <UnitPicker units={groups.map((group) => group[0])} current={index} onPick={(next) => setReference((groups[next].find((variant) => variant.origin === current.origin) ?? groups[next][0]).reference)} />
              ) : null}
              {origins.length > 1 ? (
                <ChoiceRow title="Origine">
                  {origins.map((variant) => (
                    <ChoiceChip key={variant.reference} label={variant.origin!} chosen={variant.reference === current.reference} stock={variant.stock} onPick={() => setReference(variant.reference)} />
                  ))}
                </ChoiceRow>
              ) : null}
            </>
          ) : undefined
        }
      />
    </div>
  );
}
