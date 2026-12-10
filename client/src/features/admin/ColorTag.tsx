"use client";

import { useShopColorsQuery } from "./api/shopPickerApi";

// La couleur d'un produit, en puce (10/12, demande de Mehdi) : la pastille de la vraie teinte et son nom, pour
// distinguer deux produits identiques d'un coup d'œil. Une couleur hors de la palette garde son nom, pastille grise.
export default function ColorTag({ color, className = "" }: { color: string | undefined; className?: string }) {
  const { data: palette } = useShopColorsQuery();
  if (!color) return null;
  return (
    <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-surface px-2 py-0.5 text-xs font-semibold text-ink ${className}`}>
      <span aria-hidden="true" className="size-3.5 shrink-0 rounded-full border border-ink-muted/60 bg-surface-2" style={{ background: palette?.[color] }} />
      <span className="truncate">{color}</span>
    </span>
  );
}
