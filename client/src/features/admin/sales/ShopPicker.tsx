"use client";

import { useState } from "react";
import ProductImage from "@/components/ui/ProductImage";
import BrandLogo from "@/components/ui/BrandLogo";
import { CONDITION_LABELS, DEVICE_KINDS } from "@/config/catalog";
import CategoryArt from "@/features/categories/CategoryArt";
import SeriesCard from "@/features/shop/SeriesCard";
import { formatPrice } from "@/lib/format";
import type { Category, PosterModel, ProductKind } from "@/types/api";
import {
  useShopAccessoriesQuery,
  useShopCategoriesQuery,
  useShopColorsQuery,
  useShopPosterQuery,
  useShopSeriesQuery,
} from "../api/shopPickerApi";
import { useSearchVariantsQuery } from "../api/salesApi";
import { hitsOfModel, pickedMessage, type OnTicket, type VariantHit } from "./ticket";
import VariantDetailDialog from "./VariantDetailDialog";
import VariantPicker, { VariantCard } from "./VariantPicker";

type Condition = "new" | "refurbished" | undefined;

// La recherche de produit du comptoir, dans une fenêtre (refonte du 18/11) : le même parcours que le
// site en ligne (catégories, marques, séries, modèles), puis les variantes en stock du modèle choisi
// (neuf scellé, affaire, couleurs, stockages) à ajouter au ticket. Un onglet « Rechercher » garde la
// recherche par mots ou par référence pour le vendeur qui sait ce qu'il veut.
// `quantities` : ce qui est déjà dans le ticket, par référence (19/11). Chaque carte affiche « ✓ 2 au ticket », un « + »
// pour ajouter et, avec `onRemove`, un « − » pour retirer un exemplaire : un ajout ne passe plus inaperçu. Le
// message du haut suit les deux. Sans `quantities` (réparations), la fenêtre garde le message simple.
// `onPickColor` (réparations, 23/11) : on ne choisit qu'un modèle et sa couleur, sans stock ni état (neuf, affaire) :
// l'appareil du client n'a rien à voir avec ce qui est en vente : un modèle épuisé se choisit aussi (11/12). Seuls les appareils sont proposés, sans recherche
// par mots, et `onPick` n'est pas appelé.
export default function ShopPicker({
  onPick,
  onPickColor,
  colorKinds = DEVICE_KINDS,
  onRemove,
  quantities,
  disabledReferences,
  addedLabel,
  startOnSearch = false,
}: {
  onPick?: (hit: VariantHit) => void;
  onPickColor?: (modelName: string, color: string, kind: ProductKind) => void;
  // En choix de couleur, les sortes d'appareils proposées (une reprise n'a pas de montre).
  colorKinds?: ProductKind[];
  onRemove?: (hit: VariantHit) => void;
  quantities?: Record<string, OnTicket>;
  // Les références qu'on ne peut pas (re)choisir (modifier une commande, 04/12) : leur carte est grisée « déjà ajouté ».
  disabledReferences?: string[];
  // Le début du message après un ajout, quand ce n'est pas un ticket (« Ajouté à la commande »).
  addedLabel?: string;
  // Commencer sur « Rechercher », le champ prêt à taper.
  startOnSearch?: boolean;
}) {
  const [tab, setTab] = useState<"browse" | "search">(startOnSearch ? "search" : "browse");
  const [category, setCategory] = useState<Category | null>(null);
  const [brand, setBrand] = useState<string | null>(null);
  const [series, setSeries] = useState<{ slug: string; name: string } | null>(null);
  const [model, setModel] = useState<PosterModel | null>(null);
  // Le type d'accessoires choisi (Coques, Chargeurs…), à la place des marques et des séries.
  const [type, setType] = useState<{ slug: string; name: string } | null>(null);
  // Le dernier ajout : la fenêtre reste ouverte (on peut ajouter plusieurs appareils), il faut donc
  // dire que le clic a marché.
  const [added, setAdded] = useState<{ reference: string; name: string } | null>(null);

  function pick(hit: VariantHit) {
    onPick?.(hit);
    setAdded({ reference: hit.reference, name: `${hit.productName}${hit.condition === "new" ? "" : " (occasion)"}` });
  }
  // Le « − » d'une carte : le message du haut dit ce qui reste dans le ticket, ou « retiré ».
  function remove(hit: VariantHit) {
    onRemove?.(hit);
    setAdded({ reference: hit.reference, name: `${hit.productName}${hit.condition === "new" ? "" : " (occasion)"}` });
  }
  const onRemoveCard = onRemove ? remove : undefined;
  // Sans `onPick` (consultation), les cartes montrent le prix, le stock et le détail, sans bouton d'ajout.
  const onPickCard = onPick ? pick : undefined;

  // Revenir à une étape plus haute efface celles qui la suivent.
  const toCategories = () => {
    setCategory(null);
    setType(null);
    setBrand(null);
    setSeries(null);
    setModel(null);
  };
  const toCategory = () => {
    setType(null);
    setBrand(null);
    setSeries(null);
    setModel(null);
  };

  const crumbs: { label: string; onClick: () => void }[] = [];
  if (category) crumbs.push({ label: "Catégories", onClick: toCategories });
  if (category && (series || type)) crumbs.push({ label: category.name, onClick: toCategory });
  if (series && model) crumbs.push({ label: series.name, onClick: () => setModel(null) });

  return (
    <div className="space-y-4">
      {onPickColor ? null : (
        // Collée en haut : le message reste visible même quand la liste des appareils défile.
        <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 bg-surface py-1">
          <div role="group" aria-label="Façon de chercher" className="segmented w-auto">
            <Tab selected={tab === "browse"} onClick={() => setTab("browse")}>
              Parcourir
            </Tab>
            <Tab selected={tab === "search"} onClick={() => setTab("search")}>
              Rechercher
            </Tab>
          </div>
          {added ? (
            <p role="status" className="ml-auto rounded-full bg-blue-soft px-3 py-1 text-sm font-semibold">
              {addedLabel ? `${addedLabel} : ${added.name}` : pickedMessage(added.name, added.reference, quantities)}
            </p>
          ) : null}
        </div>
      )}

      {tab === "search" ? (
        <VariantPicker grid focus={startOnSearch} onPick={onPickCard} onRemove={onRemoveCard} quantities={quantities} disabledReferences={disabledReferences} />
      ) : (
        <>
          {crumbs.length > 0 ? (
            <nav aria-label="Où je suis" className="flex flex-wrap items-center gap-1 text-sm">
              {crumbs.map((crumb) => (
                <span key={crumb.label} className="flex items-center gap-1">
                  <button type="button" className="font-semibold text-blue-ink underline-offset-2 hover:underline" onClick={crumb.onClick}>
                    {crumb.label}
                  </button>
                  <span aria-hidden="true" className="text-ink-muted">
                    ›
                  </span>
                </span>
              ))}
              <span className="font-semibold">{model?.name ?? series?.name ?? type?.name ?? category?.name}</span>
            </nav>
          ) : null}

          {!category ? (
            <Categories onPick={setCategory} kinds={onPickColor ? colorKinds : null} />
          ) : !DEVICE_KINDS.includes(category.kind) ? (
            // Les accessoires n'ont pas de séries : on choisit le type (Coques, Chargeurs…), puis le produit.
            type ? (
              <VariantPicker
                key={type.slug}
                grid
                initialCategory={category.slug}
                type={type.slug}
                label={`Chercher dans ${type.name}`}
                onPick={onPickCard}
                onRemove={onRemoveCard}
                quantities={quantities}
                disabledReferences={disabledReferences}
              />
            ) : (
              <AccessoryTypes category={category} onPick={setType} />
            )
          ) : model && series && onPickColor ? (
            <ModelColors model={model} onPick={(color) => onPickColor(model.name, color, category.kind)} />
          ) : model && series ? (
            <Variants
              category={category}
              model={model}
              onPick={onPickCard}
              onRemove={onRemoveCard}
              quantities={quantities}
              disabledReferences={disabledReferences}
            />
          ) : series && brand ? (
            <Models category={category} brand={brand} series={series.slug} onPick={setModel} anyModel={onPickColor !== undefined} />
          ) : (
            <Series
              category={category}
              brand={brand}
              onBrand={setBrand}
              onPick={(one) => {
                setSeries(one);
                setModel(null);
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

function Tab({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onClick}>
      {children}
    </button>
  );
}

// L'étape 1 : les catégories, comme la page /boutique du site.
function Categories({ onPick, kinds }: { onPick: (category: Category) => void; kinds: ProductKind[] | null }) {
  const { data, isError, isLoading } = useShopCategoriesQuery();
  if (isError) return <p role="alert" className="field-error">Les catégories ne répondent pas, réessayez.</p>;
  if (isLoading || !data) return <p className="text-ink-muted">Chargement…</p>;
  const shown = kinds ? data.filter((category) => kinds.includes(category.kind)) : data;
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
      {shown.map((category) => {
        const empty = !kinds && category.productCount === 0;
        return (
          <li key={category.slug} className="flex">
            <button
              type="button"
              disabled={empty}
              onClick={() => onPick(category)}
              className="block h-full w-full rounded-[var(--radius-block)] border border-line bg-surface text-center transition-[border-color,transform] enabled:hover:-translate-y-1 enabled:hover:border-blue-ink disabled:opacity-45"
            >
              <span className="relative mx-3 mt-3 block aspect-[5/4] overflow-hidden">
                <CategoryArt
                  category={{ kind: category.kind, photos: category.photos, fallbackImage: category.fallbackImage }}
                  className="absolute inset-0"
                  sizes="(min-width: 768px) 200px, 45vw"
                />
              </span>
              <span className={`block px-3 pt-1 pb-4 font-display text-sm font-bold sm:text-base ${empty ? "line-through" : ""}`}>
                {category.name}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// L'étape 2 des accessoires : les types, comme dans le Catalogue.
function AccessoryTypes({ category, onPick }: { category: Category; onPick: (type: { slug: string; name: string }) => void }) {
  const { data, isError, isLoading } = useShopAccessoriesQuery(category.slug);
  if (isError) return <p role="alert" className="field-error">Les types ne répondent pas, réessayez.</p>;
  if (isLoading || !data) return <p className="text-ink-muted">Chargement…</p>;
  if (data.types.length === 0) return <p className="card p-4">Aucun accessoire en vente pour le moment.</p>;
  return (
    <ul className="grid gap-3 min-[360px]:grid-cols-2 sm:grid-cols-3">
      {data.types.map((type) => (
        <li key={type.slug} className="flex">
          <button
            type="button"
            onClick={() => onPick({ slug: type.slug, name: type.name })}
            className="card w-full px-2 py-4 text-center font-display text-sm font-bold break-words hyphens-auto hover:border-blue-ink sm:px-4 sm:text-base"
          >
            {type.name}
          </button>
        </li>
      ))}
    </ul>
  );
}

// L'étape 2 : les puces de marques et les affiches des séries, comme la page d'une catégorie.
function Series({
  category,
  brand,
  onBrand,
  onPick,
}: {
  category: Category;
  brand: string | null;
  onBrand: (slug: string) => void;
  onPick: (series: { slug: string; name: string }) => void;
}) {
  const { data: groups, isError, isLoading } = useShopSeriesQuery(category.slug);
  const { data: palette } = useShopColorsQuery();
  if (isError) return <p role="alert" className="field-error">Les séries ne répondent pas, réessayez.</p>;
  if (isLoading || !groups) return <p className="text-ink-muted">Chargement…</p>;
  if (groups.length === 0) return <p className="card p-4">Aucun appareil de cette catégorie pour le moment.</p>;
  const group = groups.find((one) => one.brand.slug === brand) ?? groups[0];

  return (
    <div className="space-y-4">
      <ul className="chip-scroll">
        {groups.map((one) => (
          <li key={one.brand.slug} className="shrink-0">
            <button
              type="button"
              aria-pressed={one.brand.slug === group.brand.slug}
              onClick={() => onBrand(one.brand.slug)}
              className={`flex items-center gap-2 rounded-full border px-4 py-2 font-display text-sm font-bold transition-colors ${
                one.brand.slug === group.brand.slug
                  ? "border-blue bg-blue text-on-brand"
                  : "border-line bg-surface text-ink-muted hover:border-ink-muted hover:text-ink"
              }`}
            >
              {one.brand.logoUrl ? (
                <BrandLogo url={one.brand.logoUrl} size={16} width={one.brand.logoUrl.startsWith("/brands/") ? 40 : 16} />
              ) : null}
              {one.brand.name}
            </button>
          </li>
        ))}
      </ul>
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
        {group.series.map((one, index) => (
          <li key={one.slug}>
            <SeriesCard
              series={one}
              palette={palette ?? {}}
              priority={index === 0}
              onSelect={() => {
                onBrand(group.brand.slug);
                onPick({ slug: one.slug, name: one.name });
              }}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

// L'étape 3 : les modèles de la série (les colonnes de l'affiche), un seul clic pour voir ses variantes.
function Models({
  category,
  brand,
  series,
  onPick,
  anyModel,
}: {
  category: Category;
  brand: string;
  series: string;
  onPick: (model: PosterModel) => void;
  // L'appareil d'un client : le stock et les prix du magasin ne le concernent pas.
  anyModel: boolean;
}) {
  const { data, isError, isLoading } = useShopPosterQuery({ category: category.slug, brand, series });
  if (isError) return <p role="alert" className="field-error">Cette série ne répond pas, réessayez.</p>;
  if (isLoading || !data) return <p className="text-ink-muted">Chargement…</p>;
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
      {data.models.map((model) => {
        const available = anyModel || (model.onSale && !model.soldOut);
        return (
          <li key={model.name} className="flex">
            <button
              type="button"
              disabled={!available}
              onClick={() => onPick(model)}
              className="card flex w-full flex-col gap-2 p-2.5 text-left transition-[border-color] enabled:hover:border-blue-ink disabled:opacity-50"
            >
              <span className="relative block aspect-square overflow-hidden rounded-[10px] bg-surface-2">
                <ProductImage offline src={model.image} alt="" sizes="(min-width: 1280px) 200px, 40vw" />
                {!available ? <span className="badge badge-out absolute left-2 top-2">Épuisé</span> : null}
              </span>
              <span className={`text-sm leading-snug font-semibold ${available ? "" : "line-through"}`}>{model.name}</span>
              {anyModel ? null : (
                <span className="mt-auto space-y-0.5 text-xs text-ink-muted">
                  {model.newFrom !== null ? <span className="block">Neuf dès {formatPrice(model.newFrom)}</span> : null}
                  {model.dealFrom !== null ? <span className="block">Occasion dès {formatPrice(model.dealFrom)}</span> : null}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// L'étape 4 des réparations : les couleurs officielles du modèle (celles du catalogue, pas celles du stock).
function ModelColors({ model, onPick }: { model: PosterModel; onPick: (color: string) => void }) {
  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold">Quelle couleur ?</p>
      <ul className="flex flex-wrap gap-2">
        {model.colors.map((color) => (
          <li key={color}>
            <button type="button" className="chip" onClick={() => onPick(color)}>
              {color}
            </button>
          </li>
        ))}
        <li>
          <button type="button" className="chip text-ink-muted" onClick={() => onPick("")}>
            Je ne sais pas
          </button>
        </li>
      </ul>
    </div>
  );
}

// L'étape 4 : les variantes en stock du modèle (neuf scellé, affaires), à ajouter au ticket.
function Variants({
  category,
  model,
  onPick,
  onRemove,
  quantities,
  disabledReferences = [],
}: {
  category: Category;
  model: PosterModel;
  onPick?: (hit: VariantHit) => void;
  onRemove?: (hit: VariantHit) => void;
  quantities?: Record<string, OnTicket>;
  disabledReferences?: string[];
}) {
  const [condition, setCondition] = useState<Condition>(undefined);
  // L'appareil dont on regarde la fiche (bouton « Détail » des cartes).
  const [detail, setDetail] = useState<VariantHit | null>(null);
  // On cherche TOUS les états puis on filtre ici : le modèle est reconnu à son nom dans tous les états, sinon un modèle
  // sans occasion (l'iPhone 17) se voyait attribuer celles de son voisin (l'iPhone 17 Pro) (20/12).
  const { data, isError, isFetching } = useSearchVariantsQuery({ q: model.name, category: category.slug, limit: 200 });
  const hits = data ? hitsOfModel(data.hits, model.name).filter((hit) => !condition || hit.condition === condition) : [];
  const states: { value: Condition; label: string }[] = [
    { value: undefined, label: "Tous les états" },
    { value: "new", label: CONDITION_LABELS.new },
    { value: "refurbished", label: CONDITION_LABELS.refurbished },
  ];

  return (
    <div className="space-y-3">
      <div role="group" aria-label="État" className="segmented">
        {states.map((item) => (
          <button
            key={item.label}
            type="button"
            aria-pressed={condition === item.value}
            onClick={() => setCondition(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {isError ? (
        <p role="alert" className="field-error">
          La recherche ne répond pas, réessayez.
        </p>
      ) : data && hits.length === 0 && !isFetching ? (
        <p className="card p-4 text-ink-muted">Aucune variante en stock pour ce modèle.</p>
      ) : (
        <ul className="grid gap-3 min-[360px]:grid-cols-2 sm:grid-cols-3 xl:grid-cols-4" aria-busy={isFetching}>
          {hits.map((hit) => (
            <li key={hit.reference}>
              <VariantCard
                hit={hit}
                disabled={disabledReferences.includes(hit.reference)}
                onTicket={quantities?.[hit.reference]}
                onPick={onPick}
                onRemove={onRemove}
                onDetail={setDetail}
              />
            </li>
          ))}
        </ul>
      )}
      <VariantDetailDialog hit={detail} onClose={() => setDetail(null)} />
    </div>
  );
}
