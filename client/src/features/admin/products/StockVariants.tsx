"use client";

import Link from "next/link";
import { useState } from "react";
import { CONDITION_LABELS } from "@/config/catalog";
import { useAdminProductQuery } from "@/features/admin/api/productsApi";
import ColorTag from "@/features/admin/ColorTag";
import { useCanEdit } from "@/features/admin/ReadOnly";
import { formatOptions, formatPrice } from "@/lib/format";
import { isLowStock, stockGroups } from "./stockGroups";
import VariantArrivalDialog from "./VariantArrivalDialog";

// Le détail d'un stock (10/12, demande de Mehdi : voir la quantité de chaque chose), rangé par état puis par couleur
// (11/12) : une ligne par variante, avec ses options, son prix et sa quantité, ruptures comprises (20/12, pour les
// réapprovisionner). Chargé à l'ouverture. Le Gérant ajoute un arrivage d'ici, sans ouvrir la fiche.
export default function StockVariants({ productId, sheetHref }: { productId: number; sheetHref: string }) {
  const { data, isError } = useAdminProductQuery(productId);
  const canEdit = useCanEdit();
  // La variante dont la fenêtre « Arrivage » est ouverte.
  const [arrival, setArrival] = useState<number | null>(null);
  if (isError) return <p role="alert" className="field-error">Le détail ne répond pas, réessaie.</p>;
  if (!data) return <p className="text-sm text-ink-muted">Chargement…</p>;
  const groups = stockGroups(data.variants, { empty: true });
  if (groups.length === 0) return <p className="text-sm text-ink-muted">Aucune variante.</p>;
  // Une fiche s'ouvre sur la liste du bon état (`?liste=`), le reste du retour est gardé.
  const listHref = (condition: "new" | "refurbished") => `${sheetHref}&liste=${condition === "new" ? "neuf" : "occasion"}`;
  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <section key={group.condition} className="space-y-2">
          <h3 className="flex items-baseline justify-between gap-2 border-b border-line pb-1 text-base">
            {CONDITION_LABELS[group.condition]}
            <span className="flex items-baseline gap-3 text-sm font-semibold text-ink-muted">
              <span className="tabular-nums">{group.total} en stock</span>
              {canEdit ? (
                <Link href={listHref(group.condition)} className="text-blue-ink underline">
                  Modifier
                </Link>
              ) : null}
            </span>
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
                        <span className={`block text-xs ${variant.stock === 0 || isLowStock(variant) ? "font-bold text-red" : "text-ink-muted"}`}>
                          {variant.stock === 0 ? "Rupture" : `× ${variant.stock}${isLowStock(variant) ? " · bas" : ""}`}
                        </span>
                      </span>
                      {canEdit && variant.condition === "new" ? (
                        <button type="button" className="btn btn-secondary btn-small shrink-0" onClick={() => setArrival(variant.id)}>
                          + Arrivage
                        </button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>
      ))}
      <VariantArrivalDialog open={arrival !== null} variantId={arrival ?? 0} productId={productId} onClose={() => setArrival(null)} onDone={() => setArrival(null)} />
    </div>
  );
}
