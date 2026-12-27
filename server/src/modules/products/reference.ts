import type { Tx } from "../../config/db.js";
import type { ProductKind } from "../../generated/prisma/client.js";

// Le code d'une variante (12/12), seul identifiant visible depuis le retrait de la référence : la référence. C'est le code-barres de l'étiquette du magasin :
// le gérant colle une étiquette par boîte avec un code comme « SMART0893 », et le scan du Comptoir la reconnaît.
//
// Les formes connues viennent de ses étiquettes et de ses annonces : « SMART » + 4 chiffres pour un smartphone, 5 ou 6 chiffres
// seuls pour un PC (« 51057 »). Les autres familles (tablette, montre, accessoire, audiovisuel) n'ont pas de forme connue :
// les préfixes ci-dessous sont PROVISOIRES, à confirmer avec lui avant d'imprimer des étiquettes.
export const NUMBERING: Record<ProductKind, { prefix: string; digits: number }> = {
  phone: { prefix: "SMART", digits: 4 },
  laptop: { prefix: "", digits: 5 },
  tablet: { prefix: "TAB", digits: 4 },
  watch: { prefix: "WATCH", digits: 4 },
  accessory: { prefix: "ACC", digits: 4 },
  audiovisual: { prefix: "AV", digits: 4 },
};

export type VariantRow = { id: number; kind: ProductKind; reference: string | null };
export type Assigned = { id: number; kind: ProductKind; reference: string };

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Le plan, sans toucher à la base : chaque variante sans référence reçoit le numéro suivant de sa famille, après le plus grand
// déjà pris (SMART0893 existe : la suivante est SMART0894). Les références déjà posées ne changent jamais, et aucune n'est
// donnée deux fois (une référence est unique dans tout le catalogue).
export function planReferences(rows: VariantRow[]): Assigned[] {
  const taken = new Set(rows.flatMap((row) => (row.reference ? [row.reference.toUpperCase()] : [])));
  const last = new Map<ProductKind, number>();
  for (const kind of Object.keys(NUMBERING) as ProductKind[]) {
    const shape = new RegExp(`^${escape(NUMBERING[kind].prefix)}(\\d+)$`);
    const numbers = rows.flatMap((row) => {
      const match = row.kind === kind && row.reference ? shape.exec(row.reference.toUpperCase()) : null;
      return match ? [Number(match[1])] : [];
    });
    last.set(kind, numbers.length > 0 ? Math.max(...numbers) : 0);
  }

  const plan: Assigned[] = [];
  for (const row of [...rows].sort((a, b) => a.id - b.id)) {
    if (row.reference) continue;
    const { prefix, digits } = NUMBERING[row.kind];
    let candidate: string;
    do {
      const next = (last.get(row.kind) ?? 0) + 1;
      last.set(row.kind, next);
      candidate = `${prefix}${String(next).padStart(digits, "0")}`;
    } while (taken.has(candidate));
    taken.add(candidate);
    plan.push({ id: row.id, kind: row.kind, reference: candidate });
  }
  return plan;
}

// Les références à donner à `count` variantes NOUVELLES d'une famille : le numéro suivant de la famille, jamais une référence
// déjà prise. `db` : la base ou la transaction en cours.
export async function newReferences(db: Pick<Tx, "productVariant" | "variantUnit">, kind: ProductKind, count: number): Promise<string[]> {
  if (count === 0) return [];
  const existing = await db.productVariant.findMany({ select: { reference: true, product: { select: { category: { select: { kind: true } } } } } });
  // Les références des appareils sont prises elles aussi.
  const units = await db.variantUnit.findMany({ select: { reference: true, variant: { select: { product: { select: { category: { select: { kind: true } } } } } } } });
  const rows: VariantRow[] = [...existing, ...units.map((unit) => ({ reference: unit.reference, product: unit.variant.product }))].map((row, index) => ({
    id: index + 1,
    kind: row.product.category.kind,
    reference: row.reference,
  }));
  const wanted = Array.from({ length: count }, (_, index) => ({ id: rows.length + index + 1, kind, reference: null }));
  return planReferences([...rows, ...wanted]).map((item) => item.reference);
}

// Un distributeur de références pour un script qui crée beaucoup de variantes d'un coup, sans relire la base à chaque fois :
// `next("accessory")` donne ACC0217, puis ACC0218… sans jamais reprendre une référence de `existing`.
export function referencer(existing: Omit<VariantRow, "id">[]): (kind: ProductKind) => string {
  const rows: VariantRow[] = existing.map((row, index) => ({ ...row, id: index + 1 }));
  return (kind) => {
    const wanted: VariantRow = { id: rows.length + 1, kind, reference: null };
    const given = planReferences([...rows, wanted]).find((item) => item.id === wanted.id)!;
    rows.push({ ...wanted, reference: given.reference });
    return given.reference;
  };
}
