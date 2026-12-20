"use client";

import Link from "next/link";
import StandPhoto from "@/components/ui/StandPhoto";
import { SpecGlyph } from "@/components/ui/icons";
import { CONDITION_LABELS } from "@/config/catalog";
import { type Palette, swatchOf } from "@/config/colors";
import { formatPrice } from "@/lib/format";
import { priceOutOfBudget } from "./budget";
import type { ChoiceColumnData } from "./choiceColumns";
import { glowColor, specIcon } from "./series";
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
      <div className="poster-photo relative w-full">
        <div
          aria-hidden="true"
          className="poster-glow"
          style={{ background: `radial-gradient(closest-side, ${glowColor(column.glow, palette)}, transparent 75%)` }}
        />
        <StandPhoto src={column.image} alt="" sizes="(min-width: 768px) 25vw, 78vw" priority={priority} plinth={false} />
      </div>
      {column.badge ? (
        <span className={`badge ${column.badge === "new" ? "badge-new" : "badge-refurb"}`}>
          {CONDITION_LABELS[column.badge === "new" ? "new" : "refurbished"]}
        </span>
      ) : null}
      <h2 className={`poster-name text-lg font-bold text-ink ${off ? "line-through" : ""}`}>{column.title}</h2>
      <span className={`choice-stock-badge ${off ? "choice-stock-badge-off" : "choice-stock-badge-on"}`}>
        {off ? "Indisponible" : "Disponible"}
      </span>
      {off ? null : (
        <>
          {column.specs.length > 0 ? (
            <ul className="poster-specs w-full max-w-[16rem] text-left text-xs text-ink-muted">
              {column.specs.map(([key, value]) => (
                <li key={key} className="flex items-start gap-2">
                  <SpecGlyph icon={specIcon(key)} size={14} className="mt-px shrink-0 text-ink-muted" />
                  <span>
                    <span className="sr-only">{key} : </span>
                    {value}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {column.colors.length > 0 ? (
            <ul aria-label="Couleurs en stock" className="flex flex-wrap justify-center">
              {column.colors.map((color) => {
                const swatch = swatchOf(color, palette);
                return (
                  <li key={color} title={color}>
                    <span className="poster-swatch-link" data-static="">
                      {swatch ? (
                        <span aria-hidden="true" className="poster-swatch" style={{ backgroundColor: swatch }} />
                      ) : (
                        <span aria-hidden="true" className="text-xs text-ink-muted">
                          {color}
                        </span>
                      )}
                      <span className="sr-only">{color}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </>
      )}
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
    </>
  );

  // Le même habillage qu'une colonne de l'affiche de la série (PosterColumn) : colonne sans cadre, décor néon qui s'allume
  // au survol, lien étiré sur toute la colonne (18/12, demande de Mehdi : l'étape d'état ressemble à l'étape d'avant).
  const className = "poster-column poster-stack flex h-full flex-col items-center rounded-2xl px-3 pb-3 text-center";
  if (off) {
    return (
      <div aria-disabled="true" data-unavailable="true" className={`${className} opacity-50`}>
        {body}
      </div>
    );
  }
  return (
    <div className={`${className} poster-column-linked neon-deco ${outOfBudget ? "out-of-budget" : ""}`}>
      <Link href={column.href!} className="poster-link" aria-label={`${column.badge ? CONDITION_LABELS[column.badge === "new" ? "new" : "refurbished"] : column.title} : ${column.title}`} />
      {body}
    </div>
  );
}
