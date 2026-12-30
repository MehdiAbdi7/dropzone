"use client";

import ConditionBadge, { ConditionDot } from "@/features/admin/ui/ConditionBadge";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState, type ReactNode } from "react";
import BrandName from "@/components/ui/BrandName";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { DialogFooter } from "@/components/ui/DialogFooter";
import { GridIcon, ImageIcon, ListIcon, PackageIcon, PlusIcon, SearchIcon, TrashIcon } from "@/components/ui/icons";
import DevicePhoto, { useRealSize } from "@/features/admin/ui/DevicePhoto";
import AvailableToggle from "@/features/shop/AvailableToggle";
import StandPhoto from "@/components/ui/StandPhoto";
import { useCatalogQuery, useMakersQuery } from "@/features/admin/api/catalogApi";
import { useAdminProductsQuery, useDeleteProductMutation, type AdminProductFilters, type AdminProductRow } from "@/features/admin/api/productsApi";
import StockExportButton from "@/features/admin/catalog/export/StockExportButton";
import Pagination from "@/components/ui/Pagination";
import { HeadButton, PageActions } from "@/features/admin/PageSlots";
import EditDialog from "@/features/admin/products/EditDialog";
import ModelsWithoutSheet from "@/features/admin/products/ModelsWithoutSheet";
import StockVariants, { Chevron } from "@/features/admin/products/StockVariants";
import VariantQuickEdit from "@/features/admin/products/VariantQuickEdit";
import RayonHeader from "@/features/admin/rayons/RayonHeader";
import RayonNav from "@/features/admin/rayons/RayonNav";
import { useAnnounceBackStep } from "@/features/admin/BackStepContext";
import { levelUp, readSelection, selectionParams, type Selection } from "@/features/admin/rayons/selection";
import { CanEdit } from "@/features/admin/ReadOnly";
import EmptyState from "@/features/admin/ui/EmptyState";
import Loading from "@/features/admin/ui/Loading";
import SearchField from "@/features/admin/ui/SearchField";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import type { Condition } from "@/types/api";

// Ce qu'on affiche : tout, ou seulement ce qui demande un geste.
const VIEWS = [
  ["", "Tous les produits", {}],
  ["out", "Ruptures", { stock: "out" }],
  ["incomplete", "Prix à compléter", { incomplete: "1" }],
  ["draft", "Brouillons", { status: "draft" }],
] as const satisfies readonly (readonly [string, string, AdminProductFilters])[];

const CONDITIONS = [
  ["", "Tout"],
  ["new", "Neuf"],
  ["refurbished", "Occasion"],
] as const;

// La façon de lister : un tableau (une ligne par produit) ou des cartes (la photo en grand).
const LAYOUTS = [
  ["table", "Tableau", ListIcon],
  ["cards", "Cartes", GridIcon],
] as const;

const SORTS = [
  ["recent", "Plus récents"],
  ["name-asc", "De A à Z"],
  ["price-asc", "Prix croissant"],
  ["price-desc", "Prix décroissant"],
  ["range", "Par gamme"],
] as const;

export default function AdminProductsPage() {
  return (
    <Suspense>
      <Products />
    </Suspense>
  );
}

// La page « Produits » (20/12) : le rayon se choisit dans une fenêtre, la page ne montre que ses produits, « Modifier » et « Supprimer » toujours au
// même endroit. La recherche, le rayon, les filtres, le tri, la page et le détail ouvert vivent dans l'adresse (11/12) :
// le retour depuis une fiche produit ramène exactement ici.
function Products() {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [view, setView] = useState<string>(VIEWS.find(([value]) => value === params.get("vue"))?.[0] ?? "");
  const [condition, setCondition] = useState<(typeof CONDITIONS)[number][0]>(CONDITIONS.find(([value]) => value === params.get("etat"))?.[0] ?? "");
  // Le bouton « Dispo » (26/12, demande de Mehdi) : allumé d'office, sur « Tous les produits » seulement, les autres vues
  // cherchent justement ce qui manque.
  const [available, setAvailable] = useState(params.get("dispo") !== "0");
  const [selection, setSelection] = useState(() => readSelection(params));
  const [sort, setSort] = useState<(typeof SORTS)[number][0]>(SORTS.find(([value]) => value === params.get("tri"))?.[0] ?? "recent");
  // Le produit dont on regarde le détail du stock.
  const [opened, setOpened] = useState<number | null>(Number(params.get("detail")) || null);
  const [page, setPage] = useState(Number(params.get("page")) || 1);
  const [choosing, setChoosing] = useState(false);
  const [layout, setLayout] = useState<(typeof LAYOUTS)[number][0]>(params.get("affichage") === "cards" ? "cards" : "table");

  const query = new URLSearchParams(
    Object.entries({ q, vue: view, etat: condition, ...selectionParams(selection), tri: sort === "recent" ? "" : sort, dispo: available ? "" : "0", affichage: layout === "cards" ? "cards" : "", page: page > 1 ? page : "", detail: opened })
      .filter(([, value]) => value)
      .map(([key, value]) => [key, String(value)]),
  ).toString();
  const here = query ? `/admin/produits?${query}` : "/admin/produits";
  useEffect(() => {
    window.history.replaceState(null, "", here);
  }, [here]);
  // Toujours un « ? » : le détail y ajoute `&liste=`.
  const sheetHref = (id: number) => `/admin/produits/${id}?retour=${encodeURIComponent(here)}`;

  // Une marque d'accessoires : un type en compte peu, ses produits se lisent d'un coup et se trient ici.
  const { data, isFetching, error, refetch } = useAdminProductsQuery({
    q: q || undefined,
    category: selection.category || undefined,
    brand: selection.brand ?? undefined,
    series: selection.series ?? undefined,
    condition: condition || undefined,
    ...VIEWS.find(([value]) => value === view)?.[2],
    ...(view === "" && available ? { stock: "in" as const } : {}),
    sort,
    ...(selection.maker ? { limit: 50, page: 1 } : { page }),
  });
  // Les états montrés dans la liste : les deux côte à côte, ou celui choisi. Jamais additionnés.
  const shown = CONDITIONS.filter((item): item is (typeof CONDITIONS)[1] | (typeof CONDITIONS)[2] => item[0] !== "" && (condition === "" || item[0] === condition));
  const columns = shown.length === 2 ? TWO_COLUMNS : ONE_COLUMN;
  const rows = selection.maker ? data?.data.filter((product) => product.maker?.id === selection.maker) : data?.data;
  const [deleteProduct, { error: deleteError }] = useDeleteProductMutation();
  const { data: categories } = useCatalogQuery();
  const category = categories?.find((item) => item.slug === selection.category);
  const { data: makers = [] } = useMakersQuery();
  const detail = rows?.find((product) => product.id === opened);
  // La variante modifiée par-dessus le stock.
  // Une variante existante (`variantId`) ou une nouvelle (`condition`).
  const [variantEdit, setVariantEdit] = useState<{ productId: number; variantId?: number; condition?: "new" | "refurbished" } | null>(null);
  const closeVariant = useCallback(() => setVariantEdit(null), []);
  // La création reprend le rayon affiché (le formulaire veut la catégorie et la marque ensemble).
  const maker = makers.some((item) => item.id === selection.maker) ? `&fabricant=${selection.maker}` : "";
  const newHref = category && selection.brand ? `/admin/produits/nouveau?categorie=${category.id}&marque=${selection.brand}${maker}` : "/admin/produits/nouveau";

  function select(next: Selection) {
    setSelection(next);
    setPage(1);
  }
  const back = useCallback(() => {
    setSelection((current) => levelUp(current) ?? current);
    setPage(1);
  }, []);
  useAnnounceBackStep(levelUp(selection) ? back : null);
  // Supprimer : seulement un produit sans stock (sinon grisé, avec la raison), après confirmation.
  const deleteButton = (product: AdminProductRow, className: string, content: ReactNode) =>
    stockOf(product) > 0 ? (
      <button type="button" className={className} disabled aria-label={`Supprimer ${product.name} (impossible, ${stockOf(product)} en stock)`} title={`Impossible : ${stockOf(product)} en stock`}>
        {content}
      </button>
    ) : (
      <ConfirmDialog
        trigger={content}
        triggerLabel={`Supprimer ${product.name}`}
        triggerClassName={className}
        title={`Supprimer « ${product.name} » ?`}
        confirmLabel="Supprimer"
        onConfirm={() => {
          setOpened(null);
          void deleteProduct(product.id);
        }}
      >
        La fiche, ses variantes et ses photos seront effacées. La suppression ne se défait pas.
      </ConfirmDialog>
    );
  return (
    <div className="space-y-4">
      <PageActions>
        <StockExportButton scope={{ categoryId: category?.id, brandId: selection.brand ?? undefined, seriesId: selection.series ?? undefined }} />
        <CanEdit>
          <HeadButton primary icon={PlusIcon} label="Nouveau produit" short="Nouveau" href={newHref} />
        </CanEdit>
      </PageActions>

      {/* Les outils (23/12) : où chercher (le rayon), quoi (neuf, occasion, ce qui demande un geste), et la recherche. */}
      <div className="tools">
        <div className="flex gap-2">
          <button type="button" className="btn btn-secondary flex-1 justify-between gap-2 sm:flex-none" aria-haspopup="dialog" onClick={() => setChoosing(true)}>
            <GridIcon size={18} />
            <span className="truncate">{category ? "Changer de rayon" : "Choisir un rayon"}</span>
          </button>
          <Select
            label="Ce qu'on montre"
            value={view}
            options={VIEWS.map(([value, label]) => [value, label] as const)}
            onChange={(value) => {
              setView(value);
              setPage(1);
            }}
          />
        </div>
        <div role="group" aria-label="État des produits" className="segmented">
          {CONDITIONS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={condition === value}
              onClick={() => {
                setCondition(value);
                setPage(1);
              }}
            >
              {value ? <ConditionDot condition={value} /> : null}
              {label}
            </button>
          ))}
        </div>
        <SearchField
          label="Chercher un produit"
          placeholder="Nom, référence…"
          value={q}
          onChange={(value) => {
            setQ(value);
            setPage(1);
          }}
        />
      </div>

      <div className="space-y-3">
          {/* Le tri et le choix Tableau ou Cartes sont au bout du titre de la liste : on voit qu'ils ne changent que la liste. */}
          <RayonHeader
            selection={selection}
            onSelect={select}
            aside={
              <div className="flex w-full items-center gap-2 sm:w-auto">
                <Select
                  label="Trier par"
                  value={sort}
                  options={SORTS}
                  onChange={(value) => {
                    setSort(value as (typeof SORTS)[number][0]);
                    setPage(1);
                  }}
                />
                {view === "" ? (
                  <AvailableToggle
                    on={available}
                    onChange={(next) => {
                      setAvailable(next);
                      setPage(1);
                    }}
                  />
                ) : null}
                <div role="group" aria-label="Affichage de la liste" className="segmented w-auto! shrink-0">
                  {LAYOUTS.map(([value, label, LayoutIcon]) => (
                    <button key={value} type="button" aria-label={label} title={label} aria-pressed={layout === value} onClick={() => setLayout(value)}>
                      <LayoutIcon size={18} />
                    </button>
                  ))}
                </div>
              </div>
            }
          />
          {deleteError ? <p className="field-error">{errorMessage(deleteError)}</p> : null}
          {error ? (
            <div role="alert" className="tone-note flex flex-wrap items-center justify-between gap-3" data-tone="red">
              <p>Les produits ne répondent pas. Vérifiez la connexion, puis réessayez.</p>
              <button type="button" className="btn btn-secondary btn-small" onClick={() => refetch()}>
                Réessayer
              </button>
            </div>
          ) : !rows ? (
            <Loading />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={q ? SearchIcon : PackageIcon}
              title={q ? "Aucun produit trouvé" : view === "out" ? "Aucune rupture" : view === "incomplete" ? "Tous les prix sont remplis" : "Aucun produit ici"}
              text={view === "" && available ? "Éteignez « En stock uniquement » pour voir aussi les produits sans stock." : q ? "Essayez un nom plus court, ou choisissez un autre rayon." : "Choisissez un autre rayon, ou changez les filtres."}
            />
          ) : null}

          {/* Deux façons de lister (20/12, choix Tableau ou Cartes ; les cartes posent la photo sur le socle de la boutique) : le tableau, une ligne par produit (20/12, inspiré des back-offices de boutique) : sur ordinateur des
              colonnes Neuf et Occasion (ou la seule choisie), prix et quantité, et deux petites icônes au bout ; sur
              téléphone la photo, le nom, une ligne par état, et une flèche ; les cartes, la photo en grand, les deux états et deux icônes. Toucher la ligne ou la carte ouvre le stock par variante, avec « Modifier » et « Supprimer ». */}
          {!rows || rows.length === 0 ? null : layout === "cards" ? (
            <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2.5 sm:grid-cols-[repeat(4,minmax(0,1fr))] xl:grid-cols-[repeat(5,minmax(0,1fr))]" aria-busy={isFetching}>
              {rows.map((product) => (
                <li key={product.id} className="card flex flex-col overflow-hidden rounded-xl">
                  <button type="button" className="flex flex-1 flex-col text-left" onClick={() => setOpened(product.id)}>
                    <span className="relative block aspect-[4/3] w-full bg-surface-2/40">
                      <CardPhoto name={product.name} src={product.image} />
                    </span>
                    <span className="flex flex-1 flex-col gap-1 p-2.5">
                      <span className="line-clamp-2 text-sm leading-snug font-semibold">{product.name}</span>
                      <span className="truncate text-xs text-ink-muted">
                        <BrandName name={product.maker?.name ?? product.category.name} />
                      </span>
                      <span className="mt-auto space-y-0.5 pt-1 text-xs tabular-nums">
                        {shown.map(([value]) => (
                          <span key={value} className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
                            <ConditionBadge condition={value} className="self-start" />
                            {product.prices?.[value] ? (
                              <span className="font-semibold">
                                {priceLabel(product, value)} <Quantity count={quantityOf(product, value)} />
                              </span>
                            ) : (
                              <span className="text-ink-muted">—</span>
                            )}
                          </span>
                        ))}
                      </span>
                    </span>
                  </button>
                  <span className="flex justify-end gap-1 border-t border-line px-2 py-1">
                    <Link href={sheetHref(product.id)} className="row-icon" aria-label={`Vitrine de ${product.name}`} title="Vitrine : photos et textes">
                      <ImageIcon size={18} />
                    </Link>
                    <CanEdit>{deleteButton(product, "row-icon row-icon-danger", <TrashIcon size={18} />)}</CanEdit>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="card overflow-hidden rounded-xl">
              <div className="hidden items-center border-b border-line bg-surface-2/60 text-xs font-bold tracking-wide text-ink-muted uppercase sm:flex">
                <span className={`${columns} flex-1 px-4 py-2`}>
                  <span>Produit</span>
                  {shown.map(([value, label]) => (
                    <span key={value} className="flex items-center justify-end gap-1.5">
                      <ConditionDot condition={value} />
                      {label}
                    </span>
                  ))}
                </span>
                <span className="w-24 shrink-0" />
              </div>
              <ul className="divide-y divide-line" aria-busy={isFetching}>
                {rows.map((product) => (
                  <li key={product.id} className="flex items-center transition-colors hover:bg-surface-2/60">
                    <button type="button" className={`${columns} flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left sm:px-4`} onClick={() => setOpened(product.id)}>
                      <span className="flex min-w-0 flex-1 items-center gap-3">
                        <Thumbnail name={product.name} src={product.image} />
                        <span className="min-w-0">
                          <span className="line-clamp-2 text-sm leading-snug font-semibold">{product.name}</span>
                          {shown.map(([value]) =>
                            product.prices?.[value] ? (
                              <span key={value} className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-ink-muted tabular-nums sm:hidden">
                                <ConditionBadge condition={value} />
                                {priceLabel(product, value)}
                                <Quantity count={quantityOf(product, value)} />
                              </span>
                            ) : null,
                          )}
                          <span className="hidden truncate text-xs text-ink-muted sm:block">
                            <BrandName name={product.maker?.name ?? product.category.name} /> · {product.variantCount} variante{product.variantCount > 1 ? "s" : ""}
                          </span>
                        </span>
                      </span>
                      {shown.map(([value]) => (
                        <span key={value} className="hidden text-right tabular-nums sm:block">
                          {product.prices?.[value] ? (
                            <>
                              <span className="block text-sm font-bold">{priceLabel(product, value)}</span>
                              <Quantity count={quantityOf(product, value)} />
                            </>
                          ) : (
                            <span className="text-sm text-ink-muted">—</span>
                          )}
                        </span>
                      ))}
                      <span className="sm:hidden">
                        <Chevron />
                      </span>
                    </button>
                    <span className="hidden w-24 shrink-0 justify-end gap-1 pr-3 sm:flex">
                      <Link href={sheetHref(product.id)} className="row-icon" aria-label={`Vitrine de ${product.name}`} title="Vitrine : photos et textes">
                        <ImageIcon size={18} />
                      </Link>
                      <CanEdit>{deleteButton(product, "row-icon row-icon-danger", <TrashIcon size={18} />)}</CanEdit>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {data && !selection.maker ? <Pagination page={data.pagination.page} pages={data.pagination.pages} onChange={setPage} /> : null}
          {view === "" && !available && !condition && !selection.maker ? (
            <CanEdit>
              <ModelsWithoutSheet shelf={{ categoryId: category?.id ?? null, brandId: selection.brand, seriesId: selection.series, q }} />
            </CanEdit>
          ) : null}
      </div>

      <EditDialog open={choosing} title="Choisir un rayon" size="md" done="Voir les produits" onClose={() => setChoosing(false)}>
        <RayonNav selection={selection} onSelect={select} />
        <div className="border-t border-line pt-3">
          <Link href="/admin/catalogue/modeles" className="btn btn-secondary">
            Tous les modèles
          </Link>
        </div>
      </EditDialog>
      <EditDialog open={detail !== undefined} title={detail?.name ?? "Stock"} size="md" onClose={() => setOpened(null)}>
        {detail ? (
          <>
            <StockVariants
              productId={detail.id}
              sheetHref={sheetHref(detail.id)}
              onEditVariant={(variantId) => setVariantEdit({ productId: detail.id, variantId })}
              onAddVariant={(condition) => setVariantEdit({ productId: detail.id, condition })}
            />
            {/* Les deux gestes sur le produit, dans le bas de la fenêtre : supprimer à gauche, la vitrine à droite. */}
            <DialogFooter>
              <CanEdit>
                {stockOf(detail) > 0 ? (
                  <span className="mr-auto self-center text-xs text-ink-muted">Supprimable une fois le stock à zéro.</span>
                ) : (
                  deleteButton(detail, "btn btn-danger mr-auto", "Supprimer")
                )}
              </CanEdit>
              <Link href={sheetHref(detail.id)} className="btn btn-secondary gap-1.5 whitespace-nowrap">
                <ImageIcon size={18} />
                Vitrine
              </Link>
            </DialogFooter>
          </>
        ) : null}
      </EditDialog>
      {/* La variante touchée dans le stock s'ouvre par-dessus, sans quitter la page ; fermée, on retrouve le stock. */}
      {variantEdit ? <VariantQuickEdit {...variantEdit} onClose={closeVariant} /> : null}
    </div>
  );
}

// Le prix d'un état : « dès » quand ses variantes n'ont pas toutes le même.
const priceLabel = (product: AdminProductRow, condition: Condition) => {
  const price = product.prices?.[condition];
  if (!price) return "—";
  return price.several ? `dès ${formatPrice(price.from)}` : formatPrice(price.from);
};
const quantityOf = (product: AdminProductRow, condition: Condition) => (condition === "new" ? product.newStock : product.refurbishedAvailable);

const stockOf = (product: AdminProductRow) => product.newStock + product.refurbishedAvailable;

// Les colonnes d'une ligne sur ordinateur : le produit, puis une colonne par état montré (les mêmes que l'en-tête).
const ONE_COLUMN = "sm:grid sm:grid-cols-[minmax(0,1fr)_10rem] sm:gap-4";
const TWO_COLUMNS = "sm:grid sm:grid-cols-[minmax(0,1fr)_9rem_9rem] sm:gap-4";
// Combien il en reste : rouge à zéro, pour repérer une rupture sans lire les chiffres.
function Quantity({ count }: { count: number }) {
  return <span className={`text-xs whitespace-nowrap ${count === 0 ? "font-bold text-red" : "font-normal text-ink-muted"}`}>{count === 0 ? "Épuisé" : `${count} en stock`}</span>;
}

// Une liste déroulante compacte, dont le choix affiché dit déjà ce qu'elle règle.
function Select({ label, value, options, onChange }: { label: string; value: string; options: readonly (readonly [string, string])[]; onChange: (value: string) => void }) {
  return (
    <select className="admin-select min-w-0 flex-1 sm:flex-none" aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
      {options.map(([key, name]) => (
        <option key={key} value={key}>
          {name}
        </option>
      ))}
    </select>
  );
}

// Sur son socle, à sa vraie taille à côté des autres (30/12).
function CardPhoto({ name, src }: { name: string; src: string | null }) {
  return <StandPhoto offline src={src} size={useRealSize(name)} alt="" sizes="(min-width: 1280px) 15vw, (min-width: 640px) 22vw, 45vw" />;
}

function Thumbnail({ name, src }: { name: string; src: string | null }) {
  return (
    <span className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-surface-2">
      <DevicePhoto name={name} src={src} alt="" sizes="56px" className="p-0.5" />
    </span>
  );
}
