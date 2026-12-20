"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState, type ReactNode } from "react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { SearchIcon } from "@/components/ui/icons";
import ProductImage from "@/components/ui/ProductImage";
import StandPhoto from "@/components/ui/StandPhoto";
import { useCatalogQuery, useMakersQuery } from "@/features/admin/api/catalogApi";
import { useAdminProductsQuery, useDeleteProductMutation, type AdminProductFilters, type AdminProductRow } from "@/features/admin/api/productsApi";
import StockExportButton from "@/features/admin/catalog/export/StockExportButton";
import EditDialog from "@/features/admin/products/EditDialog";
import StockVariants, { Chevron } from "@/features/admin/products/StockVariants";
import VariantQuickEdit from "@/features/admin/products/VariantQuickEdit";
import RayonHeader from "@/features/admin/rayons/RayonHeader";
import RayonNav from "@/features/admin/rayons/RayonNav";
import { readSelection, selectionParams, type Selection } from "@/features/admin/rayons/selection";
import { CanEdit } from "@/features/admin/ReadOnly";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import type { Condition } from "@/types/api";

// Ce qu'on affiche : tout, ou seulement ce qui demande un geste.
const VIEWS = [
  ["", "Tous", {}],
  ["out", "Ruptures", { stock: "out" }],
  ["incomplete", "Prix à compléter", { incomplete: "1" }],
  ["draft", "Brouillons", { status: "draft" }],
] as const satisfies readonly (readonly [string, string, AdminProductFilters])[];

const CONDITIONS = [
  ["", "Tout état"],
  ["new", "Neuf"],
  ["refurbished", "Occasion"],
] as const;

// La façon de lister : un tableau (une ligne par produit) ou des cartes (la photo en grand).
const LAYOUTS = [
  ["table", "Tableau"],
  ["cards", "Cartes"],
] as const;

const SORTS = [
  ["recent", "Récents"],
  ["name-asc", "Nom, A à Z"],
  ["price-asc", "Prix croissant"],
  ["price-desc", "Prix décroissant"],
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
  const [selection, setSelection] = useState(() => readSelection(params));
  const [sort, setSort] = useState<(typeof SORTS)[number][0]>(SORTS.find(([value]) => value === params.get("tri"))?.[0] ?? "recent");
  // Le produit dont on regarde le détail du stock.
  const [opened, setOpened] = useState<number | null>(Number(params.get("detail")) || null);
  const [page, setPage] = useState(Number(params.get("page")) || 1);
  const [choosing, setChoosing] = useState(false);
  const [layout, setLayout] = useState<(typeof LAYOUTS)[number][0]>(params.get("affichage") === "cards" ? "cards" : "table");

  const query = new URLSearchParams(
    Object.entries({ q, vue: view, etat: condition, ...selectionParams(selection), tri: sort === "recent" ? "" : sort, affichage: layout === "cards" ? "cards" : "", page: page > 1 ? page : "", detail: opened })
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
    <div className="space-y-3">
      {/* Le titre est déjà dit par le sous-onglet « Produits » : la hauteur va aux produits. */}
      <h1 className="sr-only">Produits</h1>

      {/* Un cadre néon comme les autres pages (20/12) : la recherche et ses boutons, puis quatre cases de même largeur. */}
      <div className="card flex flex-col gap-3 p-3">
        <div className="flex items-center gap-2">
          <label className="admin-search min-w-0 flex-1">
            <span className="sr-only">Chercher un produit</span>
            <SearchIcon size={18} />
            <input
              className="input"
              type="search"
              autoComplete="off"
              placeholder="Chercher un produit…"
              value={q}
              onChange={(event) => {
                setQ(event.target.value);
                setPage(1);
              }}
            />
          </label>
          <button type="button" className="btn btn-secondary" aria-haspopup="dialog" onClick={() => setChoosing(true)}>
            Rayon ▾
          </button>
          <CanEdit>
            <Link href={newHref} className="btn btn-primary" aria-label="Nouveau produit">
              +<span className="hidden sm:inline"> Nouveau produit</span>
            </Link>
          </CanEdit>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Select
            label="État"
            value={condition}
            options={CONDITIONS}
            onChange={(value) => {
              setCondition(value as (typeof CONDITIONS)[number][0]);
              setPage(1);
            }}
          />
          <Select
            label="Montrer"
            value={view}
            options={VIEWS.map(([value, label]) => [value, label] as const)}
            onChange={(value) => {
              setView(value);
              setPage(1);
            }}
          />
          <Select
            label="Trier par"
            value={sort}
            options={SORTS}
            onChange={(value) => {
              setSort(value as (typeof SORTS)[number][0]);
              setPage(1);
            }}
          />
          <div className="min-w-0">
            <span className={LABEL}>Fichier</span>
            <StockExportButton scope={{ categoryId: category?.id, brandId: selection.brand ?? undefined, seriesId: selection.series ?? undefined }} />
          </div>
        </div>
      </div>

      <div className="space-y-3">
          {/* Le choix Tableau ou Cartes est au bout du titre de la liste : on voit qu'il ne change que la liste. */}
          <RayonHeader
            selection={selection}
            onSelect={select}
            aside={
              <div role="group" aria-label="Affichage de la liste" className="segmented">
                {LAYOUTS.map(([value, label]) => (
                  <button key={value} type="button" aria-pressed={layout === value} onClick={() => setLayout(value)}>
                    {label}
                  </button>
                ))}
              </div>
            }
          />
          {deleteError ? <p className="field-error">{errorMessage(deleteError)}</p> : null}
          {error ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm">
              <p>Impossible de charger les produits. Vérifiez la connexion puis réessayez.</p>
              <button type="button" className="btn btn-secondary btn-small" onClick={() => refetch()}>
                Réessayer
              </button>
            </div>
          ) : null}

          {/* Deux façons de lister (20/12, choix Tableau ou Cartes ; les cartes posent la photo sur le socle de la boutique) : le tableau, une ligne par produit (20/12, inspiré des back-offices de boutique) : sur ordinateur des
              colonnes Neuf et Occasion (ou la seule choisie), prix et quantité, et deux petites icônes au bout ; sur
              téléphone la photo, le nom, une ligne par état, et une flèche ; les cartes, la photo en grand, les deux états et deux icônes. Toucher la ligne ou la carte ouvre le stock par variante, avec « Modifier » et « Supprimer ». */}
          {layout === "cards" ? (
            <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2.5 sm:grid-cols-[repeat(4,minmax(0,1fr))] xl:grid-cols-[repeat(5,minmax(0,1fr))]" aria-busy={isFetching}>
              {rows?.map((product) => (
                <li key={product.id} className="card flex flex-col overflow-hidden rounded-xl">
                  <button type="button" className="flex flex-1 flex-col text-left" onClick={() => setOpened(product.id)}>
                    <span className="relative block aspect-[4/3] w-full bg-surface-2/40">
                      <StandPhoto src={product.image} alt="" sizes="(min-width: 1280px) 15vw, (min-width: 640px) 22vw, 45vw" />
                    </span>
                    <span className="flex flex-1 flex-col gap-1 p-2.5">
                      <span className="line-clamp-2 text-sm leading-snug font-semibold">{product.name}</span>
                      <span className="truncate text-xs text-ink-muted">{product.maker?.name ?? product.category.name}</span>
                      <span className="mt-auto space-y-0.5 pt-1 text-xs tabular-nums">
                        {shown.map(([value, label]) => (
                          <span key={value} className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
                            <span className="text-ink-muted">{label}</span>
                            {product.prices?.[value] ? (
                              <span className="font-semibold">
                                {priceLabel(product, value)} <span className="font-normal text-ink-muted">· {quantityOf(product, value)}</span>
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
                    <Link href={sheetHref(product.id)} className={ICON_BUTTON} aria-label={`Vitrine de ${product.name}`} title="Vitrine : photos et textes">
                      <Icon d={PICTURE} />
                    </Link>
                    <CanEdit>{deleteButton(product, `${ICON_BUTTON} hover:text-red`, <Icon d={TRASH} />)}</CanEdit>
                  </span>
                </li>
              ))}
              {rows?.length === 0 ? <li className="col-span-full p-6 text-sm text-ink-muted">Aucun produit.</li> : null}
            </ul>
          ) : (
            <div className="card overflow-hidden rounded-xl">
              <div className="hidden items-center border-b border-line bg-surface-2/60 text-xs font-bold tracking-wide text-ink-muted uppercase sm:flex">
                <span className={`${columns} flex-1 px-4 py-2`}>
                  <span>Produit</span>
                  {shown.map(([value, label]) => (
                    <span key={value} className="text-right">
                      {label}
                    </span>
                  ))}
                </span>
                <span className="w-24 shrink-0" />
              </div>
              <ul className="divide-y divide-line" aria-busy={isFetching}>
                {rows?.map((product) => (
                  <li key={product.id} className="flex items-center transition-colors hover:bg-surface-2/60">
                    <button type="button" className={`${columns} flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left sm:px-4`} onClick={() => setOpened(product.id)}>
                      <span className="flex min-w-0 flex-1 items-center gap-3">
                        <Thumbnail src={product.image} />
                        <span className="min-w-0">
                          <span className="line-clamp-2 text-sm leading-snug font-semibold">{product.name}</span>
                          {shown.map(([value, label]) =>
                            product.prices?.[value] ? (
                              <span key={value} className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-ink-muted tabular-nums sm:hidden">
                                <span className="font-semibold">{label}</span>
                                {priceLabel(product, value)}
                                <span className="rounded bg-surface-2 px-1.5 whitespace-nowrap">
                                  Qté <span className="font-semibold text-ink">{quantityOf(product, value)}</span>
                                </span>
                              </span>
                            ) : null,
                          )}
                          <span className="hidden truncate text-xs text-ink-muted sm:block">
                            {[product.maker?.name ?? product.category.name, `${product.variantCount} variante${product.variantCount > 1 ? "s" : ""}`].join(" · ")}
                          </span>
                        </span>
                      </span>
                      {shown.map(([value]) => (
                        <span key={value} className="hidden text-right tabular-nums sm:block">
                          {product.prices?.[value] ? (
                            <>
                              <span className="block text-sm font-semibold">{priceLabel(product, value)}</span>
                              <span className="block text-xs text-ink-muted">Qté {quantityOf(product, value)}</span>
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
                      <Link href={sheetHref(product.id)} className={ICON_BUTTON} aria-label={`Vitrine de ${product.name}`} title="Vitrine : photos et textes">
                        <Icon d={PICTURE} />
                      </Link>
                      <CanEdit>{deleteButton(product, `${ICON_BUTTON} hover:text-red`, <Icon d={TRASH} />)}</CanEdit>
                    </span>
                  </li>
                ))}
                {rows?.length === 0 ? <li className="p-6 text-sm text-ink-muted">Aucun produit.</li> : null}
              </ul>
            </div>
          )}

          {data && !selection.maker && data.pagination.pages > 1 ? (
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-ink-muted tabular-nums">
                Page {data.pagination.page} sur {data.pagination.pages}
              </p>
              <div className="flex gap-2">
                <button type="button" className="btn btn-secondary btn-small" disabled={page === 1} onClick={() => setPage(page - 1)}>
                  Précédente
                </button>
                <button type="button" className="btn btn-secondary btn-small" disabled={page >= data.pagination.pages} onClick={() => setPage(page + 1)}>
                  Suivante
                </button>
              </div>
            </div>
          ) : null}
      </div>

      <EditDialog open={choosing} title="Choisir un rayon" size="md" closeLabel="Voir les produits" onClose={() => setChoosing(false)}>
        <RayonNav selection={selection} onSelect={select} />
        <div className="flex flex-wrap gap-2 border-t border-line pt-3">
        <Link href="/admin/catalogue/modeles" className="btn btn-secondary">
          Tous les modèles
        </Link>
        </div>
      </EditDialog>
      <EditDialog open={detail !== undefined} title={detail?.name ?? "Stock"} size="md" closeLabel="Fermer" closeIcon onClose={() => setOpened(null)}>
        {detail ? (
          <>
            <StockVariants
              productId={detail.id}
              sheetHref={sheetHref(detail.id)}
              onEditVariant={(variantId) => setVariantEdit({ productId: detail.id, variantId })}
              onAddVariant={(condition) => setVariantEdit({ productId: detail.id, condition })}
            />
            {/* Les deux gestes sur le produit, collés en bas de la fenêtre : supprimer à gauche, modifier à droite. */}
            <div className="sticky bottom-0 -mx-4 -mb-4 flex items-center gap-3 border-t border-line bg-surface px-4 py-3 sm:-mx-5 sm:-mb-5 sm:px-5">
              <CanEdit>
                {stockOf(detail) > 0 ? (
                  <span className="text-xs text-ink-muted">Supprimable une fois le stock à zéro.</span>
                ) : (
                  deleteButton(detail, "btn btn-small btn-danger", "Supprimer")
                )}
              </CanEdit>
              <Link href={sheetHref(detail.id)} className="btn btn-secondary btn-small ml-auto whitespace-nowrap">
                <Icon d={PICTURE} />
                Vitrine
              </Link>
            </div>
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
// Une petite icône sans fond au bout d'une ligne, qui s'éclaire au survol.
const ICON_BUTTON = "grid size-9 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-ink-muted";
const PICTURE = "M4 5h16v14H4zM4 16l5-5 4 4M13 14l2-2 5 5M9 8.5h.01";
const TRASH = "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6";

function Icon({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

// Le petit titre au-dessus de chaque case des filtres : on sait ce que chacune règle.
const LABEL = "mb-1 block text-xs font-semibold";

// Une liste déroulante compacte : les filtres tiennent sur une ligne.
function Select({ label, value, options, onChange }: { label: string; value: string; options: readonly (readonly [string, string])[]; onChange: (value: string) => void }) {
  return (
    <label className="min-w-0">
      <span className={LABEL}>{label}</span>
      <select className="admin-select w-full" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map(([key, name]) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

function Thumbnail({ src }: { src: string | null }) {
  return (
    <span className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-surface-2">
      <ProductImage src={src} alt="" sizes="56px" className="p-0.5" />
    </span>
  );
}
