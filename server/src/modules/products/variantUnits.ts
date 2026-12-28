import type { Tx } from "../../config/db.js";
import type { ProductKind } from "../../generated/prisma/client.js";
import { newReferences } from "./reference.js";

// Une référence par appareil (27/12). La référence d'une variante est celle de son premier appareil : paniers, liens et étiquettes
// restent valables. Une variante sans appareil listé (accessoire, stock d'avant) garde sa référence et sa quantité.

// Ajoute `count` appareils disponibles à la variante, chacun avec sa référence.
export async function createUnits(tx: Tx, variant: { id: number; reference: string }, kind: ProductKind, count: number) {
  if (count <= 0) return;
  // La référence de la variante n'est reprise que si aucun appareil ne l'a portée : ni listé, ni déjà écrit sur une commande.
  const taken =
    (await tx.variantUnit.count({ where: { reference: variant.reference } })) + (await tx.orderItem.count({ where: { reference: variant.reference } }));
  const own = taken > 0 ? [] : [variant.reference];
  const references = [...own, ...(await newReferences(tx, kind, count - own.length))];
  await tx.variantUnit.createMany({ data: references.map((reference) => ({ variantId: variant.id, reference })) });
}

// Sort `quantity` exemplaires du stock d'une variante, désignée par sa référence ou par celle d'un de ses appareils.
// Rend les références des appareils partis (aucune pour une variante sans appareil listé), ou null s'il n'en reste pas assez.
// L'appareil désigné (scanné au Comptoir) part en premier, puis les plus anciens. La baisse conditionnelle du stock verrouille
// la variante jusqu'à la fin de la transaction : deux ventes ne peuvent pas prendre le même appareil.
export async function takeVariantStock(tx: Tx, reference: string, quantity: number): Promise<string[] | null> {
  const variant = await tx.productVariant.findUnique({ where: { reference }, select: { id: true } });
  const unit = await tx.variantUnit.findUnique({ where: { reference }, select: { variantId: true, origin: true, variant: { select: { origin: true } } } });
  const variantId = variant?.id ?? unit?.variantId;
  if (variantId === undefined) return null;
  // Un lot de plusieurs pays (28/12) : on ne sort que des appareils du pays que la référence désigne.
  const origin = unit && !unit.variant.origin ? unit.origin : null;
  const { count } = await tx.productVariant.updateMany({ where: { id: variantId, stock: { gte: quantity } }, data: { stock: { decrement: quantity } } });
  if (count !== 1) return null;
  if ((await tx.variantUnit.count({ where: { variantId } })) === 0) return [];
  const free = await tx.variantUnit.findMany({ where: { variantId, available: true, ...(origin ? { origin } : {}) }, orderBy: { id: "asc" }, select: { reference: true } });
  const references = free.map((unit) => unit.reference).sort((a, b) => Number(b === reference) - Number(a === reference));
  if (references.length < quantity) return null;
  const picked = references.slice(0, quantity);
  await tx.variantUnit.updateMany({ where: { reference: { in: picked } }, data: { available: false } });
  return picked;
}

// Le retour : l'appareil redevient disponible et la quantité remonte.
export async function returnVariantStock(tx: Tx, reference: string, quantity: number) {
  const unit = await tx.variantUnit.findUnique({ where: { reference }, select: { variantId: true } });
  if (unit) {
    await tx.variantUnit.update({ where: { reference }, data: { available: true } });
  } else {
    // Un appareil vendu avant que sa variante liste les siens revient avec sa référence.
    const variant = await tx.productVariant.findUnique({ where: { reference }, select: { id: true, units: { take: 1, select: { id: true } } } });
    if (variant && variant.units.length > 0) await tx.variantUnit.create({ data: { variantId: variant.id, reference } });
  }
  await tx.productVariant.updateMany({ where: unit ? { id: unit.variantId } : { reference }, data: { stock: { increment: quantity } } });
}

// Une ligne de commande, passée à un appareil précis : sa référence, aussi dans la fiche d'état recopiée (elle porte sinon
// celle de la variante).
export function forUnit<T extends { reference: string; quantity: number; conditionReport?: string | null }>(item: T, reference: string): T {
  const report = item.conditionReport
    ?.split(" · ")
    .map((part) => (part.startsWith("Réf. ") ? `Réf. ${reference}` : part))
    .join(" · ");
  return { ...item, reference, quantity: 1, ...(report ? { conditionReport: report } : {}) };
}

// Une ligne de commande par appareil. `taken[i]` : les appareils sortis pour `items[i]`.
export function perUnit<T extends { reference: string; quantity: number; conditionReport?: string | null }>(items: T[], taken: string[][]): T[] {
  return items.flatMap((item, index) => (taken[index]?.length ? taken[index].map((reference) => forUnit(item, reference)) : [item]));
}

// Pour chaque référence écrite sur une commande, la référence de sa variante (la même quand ce n'est pas un appareil listé).
export async function ownerReferences(db: Pick<Tx, "variantUnit">, references: string[]): Promise<Map<string, string>> {
  const units = await db.variantUnit.findMany({ where: { reference: { in: references } }, select: { reference: true, variant: { select: { reference: true } } } });
  const owner = new Map(units.map((unit) => [unit.reference, unit.variant.reference]));
  return new Map(references.map((reference) => [reference, owner.get(reference) ?? reference]));
}

// La variante derrière chaque référence écrite sur une commande, lue avec `load`.
export async function variantsOfReferences<T extends { reference: string }>(
  db: Pick<Tx, "variantUnit">,
  references: string[],
  load: (references: string[]) => Promise<T[]>,
): Promise<Map<string, T>> {
  const owners = await ownerReferences(db, references);
  const rows = new Map((await load([...new Set(owners.values())])).map((row) => [row.reference, row]));
  return new Map([...owners].flatMap(([reference, owner]) => (rows.has(owner) ? [[reference, rows.get(owner)!] as const] : [])));
}
