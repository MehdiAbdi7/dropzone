"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CloseIcon } from "@/components/ui/icons";
import StandPhoto from "@/components/ui/StandPhoto";
import { OPTION_ORDER_BY_KIND } from "@/config/catalog";
import AddToCartButton from "@/features/cart/AddToCartButton";
import { matchChoices } from "@/features/admin/products/choiceSearch";
import { formatPrice } from "@/lib/format";
import type { Options, ProductDetail, Variant } from "@/types/api";
import { useAccessoryDetailQuery } from "./accessoriesApi";
import OptionPill from "./OptionPill";
import { findVariant, isPossible, pillState } from "./options";
import SizePicker from "./SizePicker";

const SIZE = "Taille de l'écran";
const MODEL = "Modèle";

// La fenêtre d'achat d'un accessoire (refonte du 12/11) : on choisit chaque option, puis on
// ajoute au panier sans quitter la page Accessoires. En bas de l'écran sur téléphone, au centre
// à partir de 640 px, comme la fenêtre du panier. <dialog> natif : fond, focus et Échap gérés.
export default function AccessoryDialog({ slug, onClose }: { slug: string | null; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { data: product, isError, refetch } = useAccessoryDetailQuery(slug ?? "", { skip: !slug });

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (slug && !element.open) element.showModal();
    if (!slug && element.open) element.close();
  }, [slug]);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      aria-labelledby="accessory-dialog-title"
      className="accessory-window mx-auto mt-auto mb-0 max-h-[94dvh] w-full max-w-3xl overflow-hidden rounded-t-3xl p-0 text-ink backdrop:bg-black/60 backdrop:backdrop-blur-[2px] sm:my-auto sm:max-h-[90dvh] sm:rounded-3xl"
    >
      {/* Le décor néon des cartes (04/12) sur un cadre à part : posé sur le <dialog>, `neon-deco` remplacerait sa
          position fixe ; posé sur la zone qui défile, les traits partiraient avec le contenu. */}
      <div className="neon-deco max-h-[inherit] rounded-[inherit]">
        <div className="max-h-[inherit] overflow-y-auto">
          {/* Grande et sur une pastille (19/12, remarque de Mehdi) : lisible aussi posée sur la photo, sur téléphone. */}
          <button type="button" className="icon-btn absolute top-4 right-4 z-10 size-11 rounded-full border border-line bg-surface text-ink" aria-label="Fermer" onClick={onClose}>
            <CloseIcon size={24} />
          </button>
          {isError ? (
            <div role="alert" className="space-y-3 p-6">
              <p>Cet accessoire n&apos;a pas pu être chargé.</p>
              <button type="button" className="btn btn-secondary btn-small" onClick={() => refetch()}>
                Réessayer
              </button>
            </div>
          ) : !product || product.slug !== slug ? (
            <p className="p-6 text-ink-muted">Chargement…</p>
          ) : (
            // `key` : changer d'accessoire repart de choix vides.
            <AccessoryChoices key={product.slug} product={product} onAdded={onClose} />
          )}
        </div>
      </div>
      <span className="neon-tube window-tube" aria-hidden="true" />
    </dialog>
  );
}

// Les options d'un accessoire avec leurs valeurs, dans l'ordre de la Boutique (Modèle, Taille de
// l'écran, Puissance…) : PostgreSQL range les clés d'un JSONB par longueur, pas dans l'ordre saisi.
function optionsOf(variants: Variant[]): [string, string[]][] {
  const order = OPTION_ORDER_BY_KIND.accessory;
  const rank = (key: string) => (order.includes(key) ? order.indexOf(key) : order.length);
  return [...valuesOf(variants)].sort(([a], [b]) => rank(a) - rank(b));
}

function valuesOf(variants: Variant[]): Map<string, string[]> {
  const options = new Map<string, string[]>();
  for (const variant of variants) {
    for (const [key, value] of Object.entries(variant.options)) {
      const values = options.get(key) ?? [];
      if (!values.includes(value)) values.push(value);
      options.set(key, values);
    }
  }
  return options;
}

// `onAdded` : la fenêtre se ferme dès l'ajout au panier (demande de Mehdi, 13/11).
function AccessoryChoices({ product, onAdded }: { product: ProductDetail; onAdded: () => void }) {
  const variants = product.variants.filter((variant) => variant.condition === "new");
  const options = optionsOf(variants);
  // Une option à une seule valeur est déjà choisie.
  const [chosen, setChosen] = useState<Options>(() =>
    Object.fromEntries(options.filter(([, values]) => values.length === 1).map(([key, values]) => [key, values[0]])),
  );
  const [modelQuery, setModelQuery] = useState("");
  const choose = (key: string, value: string) => setChosen((current) => ({ ...current, [key]: value }));
  const variant = findVariant(variants, chosen);
  const missing = options.find(([key]) => !chosen[key]);
  const prices = variants.map((one) => one.price);
  const query = new URLSearchParams(chosen).toString();

  return (
    <div className="grid md:grid-cols-[280px_1fr]">
      {/* La photo encadrée, comme sur les cartes. Une hauteur fixe, centrée (19/12) : étiré sur toute la fenêtre, le cadre
          laissait l'appareil tout en bas sous un grand vide. */}
      <div className="relative m-3 mb-0 h-40 overflow-hidden rounded-2xl border border-line bg-surface-2/60 md:mb-3 md:h-80 md:self-center">
        <StandPhoto src={product.images[0]?.url ?? null} alt="" sizes="280px" />
      </div>
      <div className="space-y-4 p-5 sm:p-6">
        <div className="space-y-1.5 pe-10">
          {product.maker ? (
            <span className="inline-block rounded-full border border-line px-2 py-0.5 text-[11px] font-bold tracking-wide text-ink-muted uppercase">
              {product.maker.name}
            </span>
          ) : null}
          <h2 id="accessory-dialog-title" className="text-xl leading-tight sm:text-2xl">
            {product.name}
          </h2>
          <span className="rule-gradient block w-12" aria-hidden="true" />
          <p className="text-sm text-ink-muted">{product.description}</p>
        </div>

        {options.map(([key, values]) => (
          <fieldset key={key} className="space-y-2">
            <legend className="flex gap-2 text-xs font-bold tracking-wide text-blue-ink uppercase">
              {key}
              {chosen[key] ? <span className="font-semibold tracking-normal text-ink normal-case">{chosen[key]}</span> : null}
            </legend>
            {key === SIZE ? (
              <SizePicker variants={variants} values={values} chosen={chosen} onChoose={(size) => choose(SIZE, size)} />
            ) : key === MODEL && values.length > 8 ? (
              <div className="space-y-2">
                <input
                  type="search"
                  autoComplete="off"
                  aria-label="Cherchez votre téléphone"
                  className="input w-full"
                  placeholder={`Cherchez votre téléphone (ex. ${values[0]})`}
                  value={modelQuery}
                  onChange={(event) => setModelQuery(event.target.value)}
                />
                <ul className="flex flex-wrap gap-1.5">
                  {matchChoices(
                    values.filter((value) => isPossible(variants, key, value, chosen)),
                    modelQuery,
                    8,
                  ).map((value) => (
                    <li key={value}>
                      <OptionPill
                        small
                        label={value}
                        chosen={chosen[key] === value}
                        {...pillState(variants, key, value, chosen)}
                        onClick={() => choose(key, value)}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {values.map((value) => (
                  <OptionPill
                    key={value}
                    label={value}
                    chosen={chosen[key] === value}
                    {...pillState(variants, key, value, chosen)}
                    onClick={() => choose(key, value)}
                  />
                ))}
              </div>
            )}
          </fieldset>
        ))}

        <div className="space-y-3 border-t border-line pt-4">
          {variant ? (
            <AddToCartButton variant={variant} onAdded={onAdded} />
          ) : (
            <>
              <p className="font-display text-2xl font-bold text-blue-ink tabular-nums">
                {new Set(prices).size > 1 ? <span className="text-sm font-medium text-ink-muted">dès </span> : null}
                {formatPrice(Math.min(...prices))}
              </p>
              <button type="button" className="btn btn-secondary w-full" disabled>
                Choisissez : {missing ? missing[0].toLowerCase() : "une option"}
              </button>
            </>
          )}
          <Link href={`/produits/${product.slug}${query ? `?${query}` : ""}`} className="block text-center text-sm text-blue-ink underline">
            Voir la fiche complète
          </Link>
        </div>
      </div>
    </div>
  );
}
