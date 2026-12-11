import type { ProductKind } from "../../generated/prisma/client.js";
import { Prisma } from "../../generated/prisma/client.js";
import type { prisma as appPrisma } from "../../config/db.js";

// Donne une référence à chaque variante qui n'en a pas (11/12). La référence est le code-barres de l'étiquette du magasin :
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

// Lit les variantes, fait le plan et, avec `apply`, l'écrit. Sans `apply`, rien n'est écrit : le plan seul est rendu.
// Une requête par paquet de 500 (une seule transaction de tableau : celle de Neon est limitée à quelques secondes).
export async function numberVariants(prisma: typeof appPrisma, { apply }: { apply: boolean }): Promise<Assigned[]> {
  const variants = await prisma.productVariant.findMany({
    select: { id: true, reference: true, product: { select: { category: { select: { kind: true } } } } },
    orderBy: { id: "asc" },
  });
  const plan = planReferences(variants.map((variant) => ({ id: variant.id, kind: variant.product.category.kind, reference: variant.reference })));
  if (!apply) return plan;

  const writes: Prisma.PrismaPromise<number>[] = [];
  for (let start = 0; start < plan.length; start += 500) {
    const values = plan.slice(start, start + 500).map((item) => Prisma.sql`(${item.id}::int, ${item.reference}::text)`);
    // `reference IS NULL` : une référence posée entre le plan et l'écriture n'est jamais écrasée.
    writes.push(prisma.$executeRaw`
      UPDATE product_variants AS v SET reference = d.reference
      FROM (VALUES ${Prisma.join(values)}) AS d(id, reference)
      WHERE v.id = d.id AND v.reference IS NULL`);
  }
  await prisma.$transaction(writes);
  return plan;
}
