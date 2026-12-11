"use client";

import { CONDITION_LABELS } from "@/config/catalog";
import { useAdminProductQuery } from "@/features/admin/api/productsApi";
import ColorTag from "@/features/admin/ColorTag";
import { formatOptions, formatPrice } from "@/lib/format";
import { stockGroups } from "./stockGroups";

// Le détail d'un stock (10/12, demande de Mehdi : voir la quantité de chaque chose), rangé par état puis par couleur
// (11/12) : une ligne par variante encore en stock, avec ses options, son prix et sa quantité. Chargé à l'ouverture.
export default function StockVariants({ productId }: { productId: number }) {
  const { data, isError } = useAdminProductQuery(productId);
  if (isError) return <p role="alert" className="field-error">Le détail ne répond pas, réessaie.</p>;
  if (!data) return <p className="text-sm text-ink-muted">Chargement…</p>;
  const groups = stockGroups(data.variants);
  if (groups.length === 0) return <p className="text-sm text-ink-muted">Plus rien en stock.</p>;
  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <section key={group.condition} className="space-y-2">
          <h3 className="flex items-baseline justify-between gap-2 border-b border-line pb-1 text-base">
            {CONDITION_LABELS[group.condition]}
            <span className="text-sm font-semibold text-ink-muted tabular-nums">{group.total} en stock</span>
          </h3>
          {group.colors.map(({ color, lines }) => (
            <div key={color} className="rounded-lg border border-line bg-surface-2 p-2">
              <ColorTag color={color || undefined} />
              <ul className="divide-y divide-line">
                {lines.map((variant) => {
                  // La couleur est déjà le titre du bloc.
                  const options = Object.fromEntries(Object.entries(variant.options).filter(([key]) => key !== "Couleur"));
                  return (
                    // Deux colonnes seulement : les options à gauche passent à la ligne, le prix et la quantité restent à droite.
                    <li key={variant.id} className="flex items-center justify-between gap-3 py-1.5 text-sm">
                      <span className="min-w-0 flex-1 break-words">
                        {formatOptions(options) || "Modèle unique"}
                        {variant.reference ? <span className="block text-xs break-all text-ink-muted">{variant.reference}</span> : null}
                      </span>
                      <span className="shrink-0 text-right tabular-nums">
                        <span className="block font-bold">{formatPrice(variant.price)}</span>
                        <span className="block text-xs text-ink-muted">× {variant.stock}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
