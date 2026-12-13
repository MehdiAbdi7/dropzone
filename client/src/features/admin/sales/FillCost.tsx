"use client";

import { useEffect } from "react";
import { useSearchVariantsQuery } from "../api/salesApi";

// Une ligne ajoutée au ticket avant le code n'a pas reçu le prix d'achat (13/12) : une fois le code tapé, on relit
// l'appareil par sa référence et on le donne à la ligne.
export default function FillCost({ reference, onCost }: { reference: string; onCost: (purchasePrice: number | null) => void }) {
  const { data } = useSearchVariantsQuery({ q: reference, limit: 5 });
  const hit = data?.hits.find((item) => item.reference === reference);
  useEffect(() => {
    if (hit && hit.purchasePrice !== undefined) onCost(hit.purchasePrice);
  }, [hit, onCost]);
  return null;
}
