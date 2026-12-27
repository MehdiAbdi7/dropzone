import type { Tx } from "../../config/db.js";
import { createUnits } from "../../modules/products/variantUnits.js";

export type AssignReport = { product: string; variant: string; references: string[] }[];

// Donne sa référence à chaque appareil déjà en stock (27/12). Relancé, il ne fait que compléter ce qui manque.
export async function assignUnits(tx: Tx): Promise<AssignReport> {
  const variants = await tx.productVariant.findMany({
    where: { stock: { gt: 0 }, product: { category: { kind: { not: "accessory" } } } },
    orderBy: { id: "asc" },
    select: { id: true, reference: true, stock: true, product: { select: { name: true, category: { select: { kind: true } } } } },
  });
  const report: AssignReport = [];
  for (const variant of variants) {
    const before = await tx.variantUnit.findMany({ where: { variantId: variant.id }, select: { reference: true, available: true } });
    const missing = variant.stock - before.filter((unit) => unit.available).length;
    if (missing <= 0) continue;
    await createUnits(tx, variant, variant.product.category.kind, missing);
    const known = new Set(before.map((unit) => unit.reference));
    const after = await tx.variantUnit.findMany({ where: { variantId: variant.id }, orderBy: { id: "asc" }, select: { reference: true } });
    report.push({ product: variant.product.name, variant: variant.reference, references: after.map((unit) => unit.reference).filter((reference) => !known.has(reference)) });
  }
  return report;
}
