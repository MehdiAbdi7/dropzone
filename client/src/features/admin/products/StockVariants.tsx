"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { CONDITION_LABELS } from "@/config/catalog";
import { useAdminProductQuery } from "@/features/admin/api/productsApi";
import ColorTag from "@/features/admin/ColorTag";
import { useCanEdit } from "@/features/admin/ReadOnly";
import { formatOptions, formatPrice } from "@/lib/format";
import { stockGroups } from "./stockGroups";
import VariantArrivalDialog from "./VariantArrivalDialog";

// Le détail d'un stock (10/12, demande de Mehdi : voir la quantité de chaque chose), rangé par état puis par couleur
// (11/12) : une ligne par variante, ruptures comprises (20/12, pour les réapprovisionner). Toucher une ligne ouvre
// sa fenêtre par-dessus (20/12, `onEditVariant`), sans quitter la page ; un accessoire, dont les versions s'enregistrent
// ensemble, ouvre sa fiche. « + » ajoute un arrivage sur place.
export default function StockVariants({
  productId,
  sheetHref,
  onEditVariant,
  onAddVariant,
}: {
  productId: number;
  sheetHref: string;
  onEditVariant: (variantId: number) => void;
  // Ajouter du stock d'une autre sorte (20/12) : une nouvelle variante, dans la même fenêtre par-dessus.
  onAddVariant: (condition: "new" | "refurbished") => void;
}) {
  const { data, isError } = useAdminProductQuery(productId);
  const canEdit = useCanEdit();
  // La variante dont la fenêtre « Arrivage » est ouverte.
  const [arrival, setArrival] = useState<number | null>(null);
  if (isError) return <p role="alert" className="field-error">Le détail ne répond pas, réessaie.</p>;
  if (!data) return <p className="text-sm text-ink-muted">Chargement…</p>;
  const groups = stockGroups(data.variants, { empty: true });
  const inPlace = data.category.kind !== "accessory";
  // Les ajouts : un neuf ou une occasion pour un appareil ; une version d'accessoire s'ajoute dans sa fiche.
  const adds = canEdit ? (
    <div className="flex flex-wrap gap-2">
      {inPlace ? (
        <>
          <button type="button" className="btn btn-secondary btn-small" onClick={() => onAddVariant("new")}>
            + Neuf scellé
          </button>
          <button type="button" className="btn btn-secondary btn-small" onClick={() => onAddVariant("refurbished")}>
            + Occasion
          </button>
        </>
      ) : (
        <Link href={`${sheetHref}&liste=neuf`} className="btn btn-secondary btn-small">
          + Version
        </Link>
      )}
    </div>
  ) : null;
  if (groups.length === 0)
    return (
      <div className="space-y-3">
        {adds}
        <p className="text-sm text-ink-muted">Aucune variante.</p>
      </div>
    );
  const rowClass = "flex min-w-0 flex-1 items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-surface-2";
  return (
    <div className="space-y-5">
      {adds}
      {groups.map((group) => (
        <section key={group.condition} className="space-y-2">
          <h3 className="flex items-baseline justify-between gap-2 text-xs font-bold tracking-wide text-ink-muted uppercase">
            {CONDITION_LABELS[group.condition]}
            <span className="tabular-nums">{group.total} en stock</span>
          </h3>
          <div className="overflow-hidden rounded-xl border border-line bg-surface">
            {group.colors.map(({ color, lines }) => (
              <div key={color} className="border-b border-line last:border-b-0">
                {color ? (
                  <div className="bg-surface-2/60 px-3 py-1.5">
                    <ColorTag color={color} />
                  </div>
                ) : null}
                <ul className="divide-y divide-line">
                  {lines.map((variant) => {
                    // La couleur est déjà le titre du bloc.
                    const options = Object.fromEntries(Object.entries(variant.options).filter(([key]) => key !== "Couleur"));
                    return (
                      <li key={variant.id} className="flex items-center">
                        <Row className={rowClass} href={inPlace ? null : `${sheetHref}&variante=${variant.id}`} onClick={() => onEditVariant(variant.id)}>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{formatOptions(options) || "Modèle unique"}</span>
                            {variant.reference ? <span className="block truncate text-xs text-ink-muted">{variant.reference}</span> : null}
                          </span>
                          <span className="shrink-0 text-right tabular-nums">
                            <span className="block text-sm font-semibold">{formatPrice(variant.price)}</span>
                            <span className="block text-xs text-ink-muted">× {variant.stock}</span>
                          </span>
                          <Chevron />
                        </Row>
                        {canEdit && variant.condition === "new" ? (
                          <button
                            type="button"
                            className="mr-2 grid size-8 shrink-0 place-items-center rounded-lg border border-line text-ink-muted transition-colors hover:border-blue-ink hover:text-ink"
                            aria-label={`Arrivage : ${formatOptions(variant.options) || "modèle unique"}`}
                            title="Arrivage"
                            onClick={() => setArrival(variant.id)}
                          >
                            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                              <path d="M12 5v14M5 12h14" />
                            </svg>
                          </button>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ))}
      <VariantArrivalDialog open={arrival !== null} variantId={arrival ?? 0} productId={productId} onClose={() => setArrival(null)} onDone={() => setArrival(null)} />
    </div>
  );
}

// Une ligne qui ouvre la variante : un bouton sur place, ou un lien vers la fiche.
function Row({ href, onClick, className, children }: { href: string | null; onClick: () => void; className: string; children: ReactNode }) {
  return href ? (
    <Link href={href} className={className}>
      {children}
    </Link>
  ) : (
    <button type="button" className={className} onClick={onClick}>
      {children}
    </button>
  );
}

// La flèche d'une ligne qui ouvre quelque chose.
export function Chevron() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0 text-ink-muted" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}
