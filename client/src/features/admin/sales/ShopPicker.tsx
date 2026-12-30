"use client";

import { ConditionDot } from "@/features/admin/ui/ConditionBadge";
import { useEffect, useRef, useState } from "react";
import DevicePhoto from "@/features/admin/ui/DevicePhoto";
import { CONDITION_LABELS, DEVICE_KINDS } from "@/config/catalog";
import { swatchOf } from "@/config/colors";
import CategoryGrid from "@/features/categories/CategoryGrid";
import TypeCover from "@/features/accessories/TypeCover";
import { typeTiles } from "@/features/accessories/filters";
import { brandChoices } from "@/features/shop/shopFilters";
import { type Budget, filterByBudget, seriesPrices, sliderBounds } from "@/features/shop/budget";
import BudgetPicker from "@/features/shop/BudgetPicker";
import FilterPicker from "@/features/shop/FilterPicker";
import SeriesCover from "@/features/shop/SeriesCover";
import SeriesStage from "@/features/shop/SeriesStage";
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
import { useScan } from "../counter/useScan";
import SearchField from "../ui/SearchField";
import PickerJourney, { type PickerStep } from "./PickerJourney";
import { hitsOfModel, pickedMessage, type VariantHit } from "./ticket";
import VariantPicker, { VariantGrid, type CardActions } from "./VariantPicker";
import Loading from "@/features/admin/ui/Loading";

type Condition = "new" | "refurbished" | undefined;

// Trouver un produit, dans une fenêtre (Comptoir, modifier une commande, remplacer un appareil) : le parcours de la boutique, avec
// sa mosaïque de rayons, sa barre d'étapes et ses affiches de séries (23/12, demande de Mehdi). Le champ du haut va plus vite
// quand on sait ce qu'on cherche : des mots ou une référence montrent les produits en stock ; vide, on revient au parcours.
// `quantities` : ce qui est déjà dans le ticket, par référence (19/11). La carte s'encadre, un « + » ajoute et, avec
// `onRemove`, un « − » retire un exemplaire. La ligne sous le champ dit ce qui vient de changer.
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
  message,
}: CardActions & {
  onPickColor?: (modelName: string, color: string, kind: ProductKind) => void;
  // En choix de couleur, les sortes d'appareils proposées (une reprise n'a pas de montre).
  colorKinds?: ProductKind[];
  // Le début du message après un ajout, quand ce n'est pas un ticket (« Ajouté à la commande »).
  addedLabel?: string;
  // Au Comptoir : ce que le dernier scan de la douchette a donné, qui passe devant.
  message?: string;
}) {
  const [text, setText] = useState("");
  // La douchette écrit comme un clavier : si le curseur est dans le champ, le code scanné y reste. On l'efface, l'article
  // vient d'être ajouté (seulement au Comptoir, qui sait quoi faire d'un scan).
  useScan(() => {
    if (message !== undefined) setText("");
  });
  // Un seul caractère ne cherche rien de précis (l'API le refuse) : on reste sur le parcours.
  const words = text.trim().length < 2 ? "" : text.trim();
  const [category, setCategory] = useState<Category | null>(null);
  const [brand, setBrand] = useState<string | null>(null);
  // Le budget du client servi : gardé ici tant que la fenêtre est ouverte, à part de celui de la boutique.
  const [budget, setBudget] = useState<Budget | null>(null);
  const [series, setSeries] = useState<{ slug: string; name: string } | null>(null);
  const [model, setModel] = useState<PosterModel | null>(null);
  // Le type d'accessoires choisi (Coques, Chargeurs…), à la place des marques et des séries.
  const [type, setType] = useState<{ slug: string; name: string } | null>(null);
  // Le dernier ajout : la fenêtre reste ouverte (on peut ajouter plusieurs appareils), il faut donc
  // dire que le clic a marché.
  const [added, setAdded] = useState<{ reference: string; name: string } | null>(null);

  // Une étape plus loin (une série, un modèle), la liste change : la fenêtre remonte en haut.
  const root = useRef<HTMLDivElement>(null);
  const step = [category?.slug, type?.slug, series?.slug, model?.name].join("/");
  useEffect(() => {
    root.current?.closest(".window-body")?.scrollTo(0, 0);
  }, [step]);

  function pick(hit: VariantHit) {
    onPick?.(hit);
    setAdded({ reference: hit.reference, name: `${hit.productName}${hit.condition === "new" ? "" : " (occasion)"}` });
  }
  // Le « − » d'une carte : le message du haut dit ce qui reste dans le ticket, ou « retiré ».
  function remove(hit: VariantHit) {
    onRemove?.(hit);
    setAdded({ reference: hit.reference, name: `${hit.productName}${hit.condition === "new" ? "" : " (occasion)"}` });
  }
  const actions: CardActions = {
    // Sans `onPick` (consultation), les cartes montrent le prix, le stock et la fiche, sans bouton d'ajout.
    onPick: onPick ? pick : undefined,
    onRemove: onRemove ? remove : undefined,
    quantities,
    disabledReferences,
  };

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

  const steps: PickerStep[] = category
    ? [
        { label: "Catégorie", ask: "Choisissez la catégorie", value: category.name, onClick: toCategories },
        ...(DEVICE_KINDS.includes(category.kind)
          ? [
              { label: "Marque et série", ask: "Choisissez la marque et la série", value: series?.name ?? null, onClick: toCategory },
              { label: "Modèle", ask: "Choisissez le modèle", value: model?.name ?? null, onClick: () => setModel(null) },
              onPickColor
                ? { label: "Couleur", ask: "Choisissez la couleur", value: null, onClick: () => {} }
                : { label: "Appareil", ask: "Choisissez l'appareil", value: null, onClick: () => {} },
            ]
          : [
              { label: "Type", ask: "Choisissez le type", value: type?.name ?? null, onClick: toCategory },
              { label: "Article", ask: "Choisissez l'article", value: null, onClick: () => {} },
            ]),
      ]
    : [];

  const note = message || (added ? (addedLabel ? `${addedLabel} : ${added.name}` : pickedMessage(added.name, added.reference, quantities)) : "");

  return (
    <div ref={root} className="picker">
      {onPickColor ? null : (
        <div className="picker-bar">
          <SearchField label="Chercher un produit" placeholder="Nom, couleur, référence…" value={text} onChange={setText} />
          <p role="status" className="picker-note" data-active={note !== ""}>
            {note}
          </p>
        </div>
      )}

      {words ? (
        <VariantPicker text={words} {...actions} />
      ) : (
        <>
          {category ? <PickerJourney steps={steps} /> : null}

          {!category ? (
            <Categories
              kinds={onPickColor ? colorKinds : null}
              onPick={(chosen, brandSlug) => {
                setCategory(chosen);
                setBrand(brandSlug ?? null);
              }}
            />
          ) : !DEVICE_KINDS.includes(category.kind) ? (
            // Les accessoires n'ont pas de séries : on choisit le type (Coques, Chargeurs…), puis le produit.
            type ? (
              <VariantPicker key={type.slug} initialCategory={category.slug} type={type.slug} {...actions} />
            ) : (
              <AccessoryTypes category={category} onPick={setType} />
            )
          ) : model && series && onPickColor ? (
            <ModelColors model={model} onPick={(color) => onPickColor(model.name, color, category.kind)} />
          ) : model && series ? (
            <Variants category={category} model={model} {...actions} />
          ) : series && brand ? (
            <Models category={category} brand={brand} series={series.slug} onPick={setModel} anyModel={onPickColor !== undefined} />
          ) : (
            <Series
              category={category}
              brand={brand}
              onBrand={setBrand}
              budget={budget}
              onBudget={setBudget}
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

// L'étape 1 : la mosaïque de la page Boutique. `kinds` : l'appareil d'un client, un rayon vide se choisit aussi.
function Categories({ onPick, kinds }: { onPick: (category: Category, brand?: string) => void; kinds: ProductKind[] | null }) {
  const { data, isError, isLoading } = useShopCategoriesQuery();
  if (isError) return <p role="alert" className="field-error">Les catégories ne répondent pas, réessayez.</p>;
  if (isLoading || !data) return <Loading />;
  const shown = kinds ? data.filter((category) => kinds.includes(category.kind)) : data;
  return <CategoryGrid categories={shown} onPick={onPick} evenEmpty={kinds !== null} />;
}

// L'étape 2 des accessoires : la vitrine des types, la même que sur le site (24/12).
function AccessoryTypes({ category, onPick }: { category: Category; onPick: (type: { slug: string; name: string }) => void }) {
  const { data, isError, isLoading } = useShopAccessoriesQuery(category.slug);
  if (isError) return <p role="alert" className="field-error">Les types ne répondent pas, réessayez.</p>;
  if (isLoading || !data) return <Loading />;
  const tiles = typeTiles(data);
  if (tiles.length === 0) return <p className="card p-4">Aucun accessoire en vente pour le moment.</p>;
  return (
    <SeriesStage
      label="Types d'accessoires"
      series={tiles.map((tile) => ({
        slug: tile.slug,
        name: tile.name,
        soldOut: false,
        chips: [`${tile.count} article${tile.count > 1 ? "s" : ""}`],
        cover: (sizes, priority) => <TypeCover tile={tile} sizes={sizes} priority={priority} offline />,
        hasCover: Boolean(tile.coverUrl),
      }))}
      onSelect={(slug) => onPick(tiles.find((tile) => tile.slug === slug)!)}
    />
  );
}

// L'étape 2 : les listes « Marque » et « Budget » et la vitrine des séries, comme la page d'une catégorie.
function Series({
  category,
  brand,
  onBrand,
  budget,
  onBudget,
  onPick,
}: {
  category: Category;
  brand: string | null;
  onBrand: (slug: string) => void;
  budget: Budget | null;
  onBudget: (budget: Budget | null) => void;
  onPick: (series: { slug: string; name: string }) => void;
}) {
  const { data: groups, isError, isLoading } = useShopSeriesQuery(category.slug);
  const { data: palette } = useShopColorsQuery();
  if (isError) return <p role="alert" className="field-error">Les séries ne répondent pas, réessayez.</p>;
  if (isLoading || !groups) return <Loading />;
  if (groups.length === 0) return <p className="card p-4">Aucun appareil de cette catégorie pour le moment.</p>;
  // Une marque qui n'a rien dans le budget laisse sa place à la première qui a de quoi.
  const shown = filterByBudget(groups, budget);
  const group = shown.find((one) => one.brand.slug === brand) ?? shown[0];
  const count = (next: Budget | null) => filterByBudget(groups, next).reduce((total, one) => total + one.series.length, 0);

  return (
    <div className="space-y-3">
      <div className="relative z-10">
        <div className="filter-capsule sm:mx-auto sm:w-fit">
          <FilterPicker label="Marque" emptyText="Marque" options={brandChoices(groups, budget)} value={group?.brand.slug ?? null} onChange={(slug) => slug && onBrand(slug)} />
          <BudgetPicker bounds={sliderBounds(groups.flatMap((one) => one.series.flatMap(seriesPrices)))} value={budget} count={count} onApply={onBudget} />
        </div>
      </div>
      {!group ? (
        <p className="card budget-ink p-4">Aucun appareil dans ce budget.</p>
      ) : (
      <>
      {/* La vitrine du site (grande affiche, mini-affiches, effet d'eau) ; `key` : une autre marque repart de la première. */}
      <SeriesStage
        key={group.brand.slug}
        label="Séries"
        series={group.series.map((one) => ({
          ...one,
          chips: one.models,
          cover: (sizes, priority) => <SeriesCover series={one} palette={palette ?? {}} sizes={sizes} priority={priority} offline />,
          hasCover: Boolean(one.coverUrl),
        }))}
        onSelect={(slug) => {
          const one = group.series.find((item) => item.slug === slug)!;
          onBrand(group.brand.slug);
          onPick({ slug, name: one.name });
        }}
      />
      </>
      )}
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
  if (isLoading || !data) return <Loading />;
  return (
    <ul className="picker-models">
      {data.models.map((model) => {
        const available = anyModel || (model.onSale && !model.soldOut);
        return (
          <li key={model.name} className="flex">
            <button
              type="button"
              disabled={!available}
              onClick={() => onPick(model)}
              className="variant-card w-full gap-2 p-2.5 text-left enabled:cursor-pointer disabled:opacity-50"
            >
              <span className="relative block aspect-[4/3] overflow-hidden rounded-[10px] bg-surface-2">
                <DevicePhoto name={model.name} src={model.image} alt="" sizes="(min-width: 1280px) 200px, 40vw" />
                {!available ? <span className="badge badge-out absolute left-2 top-2">Épuisé</span> : null}
              </span>
              <span className={`text-sm leading-snug font-semibold ${available ? "" : "line-through"}`}>{model.name}</span>
              {anyModel ? null : (
                <span className="mt-auto space-y-0.5 text-xs text-ink-muted">
                  {model.newFrom !== null ? (
                    <span className="flex items-center gap-1.5">
                      <ConditionDot condition="new" />
                      Neuf dès {formatPrice(model.newFrom)}
                    </span>
                  ) : null}
                  {model.dealFrom !== null ? (
                    <span className="flex items-center gap-1.5">
                      <ConditionDot condition="refurbished" />
                      Occasion dès {formatPrice(model.dealFrom)}
                    </span>
                  ) : null}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// L'étape 4 des réparations et des reprises : les couleurs officielles du modèle (celles du catalogue, pas celles du stock),
// chacune avec sa photo. Sans photo, une grande pastille de la couleur.
function ModelColors({ model, onPick }: { model: PosterModel; onPick: (color: string) => void }) {
  const { data: palette = {} } = useShopColorsQuery();
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">Quelle couleur ?</p>
        <button type="button" className="chip text-ink-muted" onClick={() => onPick("")}>
          Je ne sais pas
        </button>
      </div>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(max(9rem,15%),1fr))] gap-3">
        {model.colors.map((color) => {
          const photo = model.colorPhotos?.[color];
          const swatch = swatchOf(color, palette);
          return (
            <li key={color}>
              <button type="button" className="variant-card w-full cursor-pointer" onClick={() => onPick(color)}>
                <span className="relative grid h-26 w-full place-items-center sm:h-48">
                  {photo ? (
                    <DevicePhoto name={model.name} src={photo} alt="" sizes="(min-width: 640px) 300px, 45vw" className="p-2 sm:p-3" />
                  ) : (
                    <span className="size-14 rounded-full border border-line" style={{ background: swatch ?? "transparent" }} />
                  )}
                </span>
                <span className="flex w-full items-center justify-center gap-2 px-2 pb-3 text-sm leading-snug font-semibold">
                  {photo && swatch ? <span className="size-4 shrink-0 rounded-full border border-line" style={{ background: swatch }} aria-hidden="true" /> : null}
                  {color}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// L'étape 4 : les variantes en stock du modèle (neuf scellé, affaires), à ajouter au ticket.
function Variants({ category, model, ...actions }: CardActions & { category: Category; model: PosterModel }) {
  const [condition, setCondition] = useState<Condition>(undefined);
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
            {item.value ? <ConditionDot condition={item.value} /> : null}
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
        <VariantGrid hits={hits} busy={isFetching} {...actions} />
      )}
    </div>
  );
}
