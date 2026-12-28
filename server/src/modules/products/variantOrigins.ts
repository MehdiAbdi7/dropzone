import type { Tx } from "../../config/db.js";

// Un lot venu de plusieurs pays (28/12) : la variante n'a alors pas d'origine à elle (null), chaque appareil porte la sienne.
// Avec un seul pays, tout reste comme avant : l'origine est sur la variante, les appareils n'en ont pas.

export const ORIGIN_KEY = "Origine";
export type OriginSplit = { origin: string; quantity: number }[];

type Unit = { reference: string; origin: string | null; available: boolean };

// Les pays d'une variante mélangée, dans l'ordre de leur premier appareil ; vide quand il n'y a rien à choisir.
// `handle` : la référence du premier appareil du pays, vendu ou non. Elle désigne « ce pays » dans le panier et les liens :
// elle ne change pas quand un autre client prend un appareil.
export function originGroups(variant: { origin: string | null; units: Unit[] }) {
  if (variant.origin) return [];
  const groups = new Map<string, { origin: string; handle: string; stock: number }>();
  for (const unit of variant.units) {
    if (!unit.origin) continue;
    const group = groups.get(unit.origin) ?? { origin: unit.origin, handle: unit.reference, stock: 0 };
    if (unit.available) group.stock += 1;
    groups.set(unit.origin, group);
  }
  return groups.size > 1 ? [...groups.values()] : [];
}

// La variante vue depuis un pays : son origine et l'option « Origine », recopiée sur la commande et ses documents.
export function ofOrigin<V extends { origin: string | null; options: unknown }>(variant: V, origin: string | null | undefined) {
  if (!origin || variant.origin) return variant;
  return { ...variant, origin, options: { ...(variant.options as Record<string, string>), [ORIGIN_KEY]: origin } };
}

// Range les appareils en stock selon la répartition saisie. Un appareil garde son pays tant qu'il en reste à pourvoir : les
// étiquettes collées restent justes. Les nouveaux, puis ceux en trop (une correction), prennent les places qui manquent.
export async function applyOrigins(tx: Tx, variantId: number, split: OriginSplit) {
  const free = await tx.variantUnit.findMany({ where: { variantId, available: true }, orderBy: { id: "asc" }, select: { id: true, origin: true } });
  const left = new Map(split.map(({ origin, quantity }) => [origin, quantity]));
  const moved = free.filter((unit) => {
    const room = unit.origin ? (left.get(unit.origin) ?? 0) : 0;
    if (room > 0) left.set(unit.origin!, room - 1);
    return room === 0;
  });
  for (const [origin, quantity] of left) {
    const ids = moved.splice(0, quantity).map((unit) => unit.id);
    if (ids.length > 0) await tx.variantUnit.updateMany({ where: { id: { in: ids } }, data: { origin } });
  }
}
