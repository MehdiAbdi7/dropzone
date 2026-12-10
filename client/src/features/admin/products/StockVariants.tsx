"use client";

import { CONDITION_LABELS } from "@/config/catalog";
import { useAdminProductQuery } from "@/features/admin/api/productsApi";
import ColorTag from "@/features/admin/ColorTag";
import { formatOptions, formatPrice } from "@/lib/format";

// Le détail d'une ligne de stock (10/12, demande de Mehdi : voir la quantité de chaque chose) : une ligne par variante
// encore en stock, avec sa couleur, son état, ses options, sa quantité et son prix. Chargé seulement à l'ouverture.
export default function StockVariants({ productId }: { productId: number }) {
  const { data, isError } = useAdminProductQuery(productId);
  if (isError) return <p role="alert" className="field-error">Le détail ne répond pas, réessaie.</p>;
  if (!data) return <p className="text-sm text-ink-muted">Chargement…</p>;
  const inStock = data.variants.filter((variant) => variant.stock > 0);
  if (inStock.length === 0) return <p className="text-sm text-ink-muted">Plus rien en stock.</p>;
  return (
    <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {inStock.map((variant) => {
        const { Couleur: color, ...options } = variant.options;
        return (
          <li key={variant.id} className="flex items-center gap-3 rounded-lg border border-line bg-surface-2 p-2">
            <span className="min-w-8 text-center font-display text-lg font-bold tabular-nums">{variant.stock}</span>
            <span className="min-w-0 flex-1 space-y-0.5">
              <ColorTag color={color} />
              <span className="block truncate text-xs text-ink-muted">
                {[CONDITION_LABELS[variant.condition], formatOptions(options), variant.reference].filter(Boolean).join(" · ")}
              </span>
            </span>
            <span className="shrink-0 text-sm font-bold tabular-nums">{formatPrice(variant.price)}</span>
          </li>
        );
      })}
    </ul>
  );
}
