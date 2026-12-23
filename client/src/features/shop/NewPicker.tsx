"use client";

import { useEffect, useState } from "react";
import { CheckIcon } from "@/components/ui/icons";
import { DEVICE_KINDS } from "@/config/catalog";
import { type Palette, swatchOf } from "@/config/colors";
import type { ProductKind, Variant } from "@/types/api";
import { inBudget, priceOutOfBudget } from "./budget";
import NewCard from "./NewCard";
import { useBudget } from "./useBudget";
import type { SpecRow } from "./specRows";
import {
  fixedOptions,
  initialSelection,
  ORIGIN_KEY,
  optionChoices,
  optionKeys,
  requestedSelection,
  selectOption,
  withOriginOption,
} from "./stock";

// Ce qui reste, écrit sur chaque puce. La première option compte tout le stock
// (« 3 en stock ») ; les suivantes comptent dans les choix d'avant (« 2 restants »).
function stockLabel(stock: number, first: boolean): string {
  if (stock === 0) {
    return "épuisé";
  }
  if (first) {
    return `${stock} en stock`;
  }
  return `${stock} restant${stock > 1 ? "s" : ""}`;
}

// Le choix d'un neuf : couleur, puis stockage… avec, sur chaque valeur, ce qui reste
// vraiment. Une valeur épuisée reste visible, barrée, et ne se clique pas. La palette
// (teintes réglées dans Listes) donne la pastille de chaque couleur. `colorChosen` : la
// couleur a été choisie à l'étape Couleur, les variantes sont déjà les siennes.
export default function NewPicker({
  variants,
  kind,
  palette,
  colorChosen = false,
  modelVariants,
  requested,
  initialReference,
  onCurrent,
  specs,
}: {
  // Les caractéristiques du modèle, fondues dans la fiche du neuf choisi (modelSpecs).
  specs?: SpecRow[];
  variants: Variant[];
  kind: ProductKind;
  palette: Palette;
  colorChosen?: boolean;
  // Toutes les variantes du produit (29/11) : une option qui n'a qu'une valeur sur le modèle n'est pas un choix (voir fixedOptions),
  // même si `variants` n'en garde qu'une partie (une couleur). Sans elles, les variantes affichées font foi.
  modelVariants?: Variant[];
  // Les options demandées par l'adresse (la colonne d'une affiche d'accessoire, 12/11).
  requested?: Record<string, string | undefined>;
  // La référence visé par l'adresse (26/11, lien d'une story) : ses options sont choisies au départ.
  initialReference?: string;
  // Prévenu de la variante choisie, au départ puis à chaque choix : la visionneuse montre ses photos et sa vidéo.
  onCurrent?: (variant: Variant) => void;
}) {
  // Deux neufs identiques mais d'origines différentes : l'origine se choisit, en dernier.
  const pickable = withOriginOption(variants);
  const fixed = fixedOptions(modelVariants ?? variants);
  // Dans la visionneuse, le stockage est toujours montré, même quand il n'y en a qu'un (23/12, demande de Mehdi) : avec le nombre
  // en stock, il garde la même place sur toutes les fiches.
  const keys = [
    ...optionKeys(variants, kind, colorChosen ? "Couleur" : undefined).filter((key) => !(key in fixed) || (colorChosen && key === "Stockage")),
    ...(pickable === variants ? [] : [ORIGIN_KEY]),
  ];
  // Les options de la variante visée (même rang dans `pickable` et dans `variants`), l'origine comprise.
  const wantedAt = initialReference ? variants.findIndex((variant) => variant.reference === initialReference) : -1;
  const start = requested ?? (wantedAt >= 0 ? pickable[wantedAt].options : undefined);
  // Le budget ne concerne que les appareils, pas les accessoires.
  const stored = useBudget();
  const device = DEVICE_KINDS.includes(kind);
  const budget = device ? stored : null;
  // Au départ, sans demande précise : un neuf dans le budget du client, s'il y en a un.
  const [selected, setSelected] = useState(() => {
    const affordable = budget ? pickable.filter((variant) => variant.stock > 0 && inBudget(variant.price, budget)) : [];
    return (start ? requestedSelection(pickable, keys, start) : null) ?? initialSelection(affordable.length > 0 ? affordable : pickable, keys);
  });
  const choices = optionChoices(pickable, keys, selected);
  // La variante d'origine (sans l'option ajoutée) part au panier.
  const index = pickable.findIndex((variant) => keys.every((key) => variant.options[key] === selected[key]));
  const current = variants[Math.max(index, 0)];
  // Dépend de la référence seulement : la fonction reçue change à chaque rendu du parent, la relancer bouclerait.
  useEffect(() => {
    onCurrent?.(current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current.reference]);

  // Les choix (stockage…). Couleur déjà choisie (la visionneuse) : ils entrent dans le coin haut gauche de la fiche, en face de
  // « Neuf scellé » (21/12), au lieu de flotter au-dessus d'elle.
  const options = choices.map(({ key, values }, index) => (
        <fieldset key={key} className={colorChosen ? "flex w-full flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-blue/45 bg-blue/10 px-3.5 py-2.5 shadow-[inset_0_1px_0_rgb(255_255_255/0.07)]" : undefined}>
          {colorChosen ? (
            <>
              {/* Dans la fiche : un petit titre comme « L'appareil », puis les puces sur la même ligne. */}
              <legend className="sr-only">{key}</legend>
              <span aria-hidden className="spec-group-title !mb-0 !border-0 !pb-0 max-sm:basis-full">
                {key === "Stockage" ? "Choisissez le stockage" : `Choisissez : ${key.toLowerCase()}`}
              </span>
            </>
          ) : (
            <legend className="label">{key}</legend>
          )}
          <div className="flex flex-wrap gap-2">
            {values.map(({ value, stock }) => {
              const swatch = key === "Couleur" ? swatchOf(value, palette) : null;
              return (
                <button
                  key={value}
                  type="button"
                  className={`chip ${colorChosen ? "relative min-h-8 whitespace-nowrap px-3 py-1" : ""} ${priceOutOfBudget(pickable.filter((variant) => variant.stock > 0 && variant.options[key] === value).map((variant) => variant.price), budget) ? "out-of-budget" : ""}`}
                  aria-pressed={selected[key] === value}
                  disabled={stock === 0}
                  onClick={() => setSelected(selectOption(pickable, keys, selected, key, value))}
                >
                  {swatch ? (
                    <span
                      aria-hidden="true"
                      className="size-3.5 shrink-0 rounded-full border border-black/20"
                      style={{ background: swatch }}
                    />
                  ) : null}
                  {colorChosen && selected[key] === value ? <CheckIcon className="size-4 shrink-0" /> : null}
                  {value}
                  {colorChosen ? (
                    stock > 0 ? (
                      <span
                        aria-label={`${stock} en stock`}
                        className={`absolute -top-2 -right-2 flex size-5 items-center justify-center rounded-full text-[0.6875rem] font-bold leading-none text-white shadow-sm ring-2 ring-surface bg-blue`}
                      >
                        {stock}
                      </span>
                    ) : null
                  ) : (
                    <span className="text-xs font-normal opacity-80">{stockLabel(stock, index === 0)}</span>
                  )}
                </button>
              );
            })}
          </div>
        </fieldset>
  ));

  return (
    <div className="space-y-5">
      {colorChosen ? null : options}

      {/* La fiche du neuf choisi : la même structure que celle d'une occasion (NewCard). */}
      {current ? <NewCard variant={current} palette={palette} specs={specs} budgeted={device} options={colorChosen && options.length > 0 ? options : undefined} /> : null}
    </div>
  );
}
