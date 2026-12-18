"use client";

import Link from "next/link";
import ProductImage from "@/components/ui/ProductImage";
import { CONDITION_LABELS } from "@/config/catalog";
import type { Palette } from "@/config/colors";
import { formatPrice } from "@/lib/format";
import { priceOutOfBudget } from "./budget";
import type { ChoiceColumnData } from "./choiceColumns";
import { glowColor } from "./series";
import { useBudget } from "./useBudget";

// Une colonne de l'affiche de choix (05/11), au style d'une colonne de l'affiche de la série
// (PosterColumn) : l'image sur la lueur, le titre, les lignes, le prix et « Choisir ». Sans
// lien (rien en stock), la colonne est grisée et son titre barré.
export default function ChoiceColumn({
  column,
  palette,
  priority,
}: {
  column: ChoiceColumnData;
  palette: Palette;
  priority: boolean;
}) {
  const off = column.href === null;
  const budget = useBudget();
  const outOfBudget = !off && priceOutOfBudget(column.prices ?? [], budget);
  const body = (
    <>
      <div className="choice-card-media poster-photo relative w-full">
        <div
          aria-hidden="true"
          className="poster-glow"
          style={{ background: `radial-gradient(closest-side, ${glowColor(column.glow, palette)}, transparent 75%)` }}
        />
        <ProductImage src={column.image} alt="" sizes="(min-width: 768px) 25vw, 78vw" priority={priority} />
      </div>
      {column.badge ? (
        <span className={`badge ${column.badge === "new" ? "bg-blue text-on-brand" : "bg-ink text-surface"}`}>
          {CONDITION_LABELS[column.badge === "new" ? "new" : "refurbished"]}
        </span>
      ) : null}
      <h2 className={`text-lg font-bold text-ink ${off ? "line-through" : ""}`}>{column.title}</h2>
      <span className={`choice-stock-badge ${off ? "choice-stock-badge-off" : "choice-stock-badge-on"}`}>
        {off ? "Indisponible" : "Disponible"}
      </span>
      <div aria-hidden="true" className="h-px w-2/3 bg-ink/15" />
      {off ? (
        <div className="choice-empty-state">
          <span aria-hidden="true" className="choice-empty-state-icon">
            i
          </span>
          <p>{column.badge ? column.lines[0] : "Aucun article en stock dans cette couleur."}</p>
        </div>
      ) : (
        <div className="space-y-0.5 text-xs text-ink-muted">
          {column.price ? (
            <p>
              {column.price.prefix}
              <span className="font-display text-base font-extrabold whitespace-nowrap text-ink">
                {formatPrice(column.price.value)}
              </span>
            </p>
          ) : null}
          {column.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
          {outOfBudget ? <p className="budget-text font-semibold">Hors de votre budget</p> : null}
        </div>
      )}
      {off ? null : (
        <span className="choice-card-cta mt-auto">Choisir</span>
      )}
    </>
  );

  const className = `poster-column poster-stack choice-card flex h-full flex-col items-center rounded-2xl px-3 pb-3 text-center ${outOfBudget ? "out-of-budget" : ""}`;
  if (off) {
    return (
      <div aria-disabled="true" data-unavailable="true" className={className}>
        {body}
      </div>
    );
  }
  return (
    <Link href={column.href!} data-available="true" className={className}>
      {body}
    </Link>
  );
}
