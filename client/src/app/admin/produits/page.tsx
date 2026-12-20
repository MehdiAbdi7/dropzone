"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import ProductImage from "@/components/ui/ProductImage";
import { useCatalogQuery, useMakersQuery } from "@/features/admin/api/catalogApi";
import { useAdminProductsQuery, useDeleteProductMutation, type AdminProductFilters, type AdminProductRow } from "@/features/admin/api/productsApi";
import StockExportButton from "@/features/admin/catalog/export/StockExportButton";
import EditDialog from "@/features/admin/products/EditDialog";
import StockVariants from "@/features/admin/products/StockVariants";
import RayonHeader from "@/features/admin/rayons/RayonHeader";
import RayonNav from "@/features/admin/rayons/RayonNav";
import { readSelection, selectionParams, type Selection } from "@/features/admin/rayons/selection";
import { CanEdit, useCanEdit } from "@/features/admin/ReadOnly";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";

// Ce qu'on affiche : tout, ou seulement ce qui demande un geste.
const VIEWS = [
  ["", "Tous", {}],
  ["low", "Stock bas", { stock: "low" }],
  ["out", "Ruptures", { stock: "out" }],
  ["incomplete", "À compléter", { incomplete: "1" }],
  ["draft", "Brouillons", { status: "draft" }],
] as const satisfies readonly (readonly [string, string, AdminProductFilters])[];

const CONDITIONS = [
  ["", "Tout état"],
  ["new", "Neuf"],
  ["refurbished", "Occasion"],
] as const;

const SORTS = [
  ["recent", "Récents"],
  ["stocked-desc", "Derniers arrivés"],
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

  const query = new URLSearchParams(
    Object.entries({ q, vue: view, etat: condition, ...selectionParams(selection), tri: sort === "recent" ? "" : sort, page: page > 1 ? page : "", detail: opened })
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
  const rows = selection.maker ? data?.data.filter((product) => product.maker?.id === selection.maker) : data?.data;
  const canEdit = useCanEdit();
  const [deleteProduct, { error: deleteError }] = useDeleteProductMutation();
  const { data: categories } = useCatalogQuery();
  const category = categories?.find((item) => item.slug === selection.category);
  const { data: makers = [] } = useMakersQuery();
  const detail = rows?.find((product) => product.id === opened);
  // La création reprend le rayon affiché (le formulaire veut la catégorie et la marque ensemble).
  const maker = makers.some((item) => item.id === selection.maker) ? `&fabricant=${selection.maker}` : "";
  const newHref = category && selection.brand ? `/admin/produits/nouveau?categorie=${category.id}&marque=${selection.brand}${maker}` : "/admin/produits/nouveau";

  function select(next: Selection) {
    setSelection(next);
    setPage(1);
  }
  // Les mêmes boutons au bout d'une ligne et dans la fenêtre du stock : des icônes sur téléphone, pour que le produit
  // tienne sur une ligne.
  const actions = (product: AdminProductRow) => {
    const edit = canEdit ? "Modifier" : "Voir";
    const trash = (
      <>
        <Icon d={TRASH} />
        <span className="hidden sm:inline">Supprimer</span>
      </>
    );
    return (
      <>
        <Link href={sheetHref(product.id)} className={`btn btn-primary ${ACTION}`} aria-label={`${edit} ${product.name}`}>
          <Icon d={PENCIL} />
          <span className="hidden sm:inline">{edit}</span>
        </Link>
        <CanEdit>
          {stockOf(product) > 0 ? (
            <button type="button" className={`btn btn-danger ${ACTION}`} disabled aria-label={`Supprimer ${product.name} (impossible, ${stockOf(product)} en stock)`} title={`${stockOf(product)} en stock`}>
              {trash}
            </button>
          ) : (
            <ConfirmDialog
              trigger={trash}
              triggerLabel={`Supprimer ${product.name}`}
              triggerClassName={`btn btn-danger ${ACTION}`}
              title={`Supprimer « ${product.name} » ?`}
              confirmLabel="Supprimer"
              onConfirm={() => {
                setOpened(null);
                void deleteProduct(product.id);
              }}
            >
              La fiche, ses variantes et ses photos seront effacées. La suppression ne se défait pas.
            </ConfirmDialog>
          )}
        </CanEdit>
      </>
    );
  };

  return (
    <div className="space-y-3">
      {/* Le titre est déjà dit par le sous-onglet « Produits » : la hauteur va aux produits. */}
      <h1 className="sr-only">Produits</h1>

      <div className="flex flex-wrap items-center gap-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Chercher un produit</span>
          <input
            className="input"
            type="search"
            placeholder="Chercher…"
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

      <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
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
          label="Afficher"
          value={view}
          options={VIEWS.map(([value, label]) => [value, label] as const)}
          onChange={(value) => {
            setView(value);
            setPage(1);
          }}
        />
        <Select
          label="Trier"
          value={sort}
          options={SORTS}
          onChange={(value) => {
            setSort(value as (typeof SORTS)[number][0]);
            setPage(1);
          }}
        />
      </div>

      {/* Seul sur sa ligne (20/12) : il ne se confond pas avec les gestes sur un produit. */}
      <div className="flex justify-end">
        <StockExportButton scope={{ categoryId: category?.id, brandId: selection.brand ?? undefined, seriesId: selection.series ?? undefined }} />
      </div>

      <div className="space-y-3">
          <RayonHeader selection={selection} onSelect={select} />
          {deleteError ? <p className="field-error">{errorMessage(deleteError)}</p> : null}
          {error ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm">
              <p>Impossible de charger les produits. Vérifiez la connexion puis réessayez.</p>
              <button type="button" className="btn btn-secondary btn-small" onClick={() => refetch()}>
                Réessayer
              </button>
            </div>
          ) : null}

          {/* Des lignes qui se replient quand la place manque : la photo et le nom, puis le prix, le stock et les boutons.
              Toucher le produit montre son stock par variante. */}
          <ul className="space-y-2" aria-busy={isFetching}>
            {rows?.map((product) => (
              <li key={product.id} className="flex items-center gap-2 rounded-xl border border-line bg-surface p-2 transition-colors hover:bg-surface-2">
                <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setOpened(product.id)}>
                  <Thumbnail src={product.image} />
                  <span className="min-w-0">
                    <span className="block text-sm leading-snug font-semibold sm:text-base">{product.name}</span>
                    {/* La quantité à côté du prix, dans sa pastille : discrète, et le nom garde toute la largeur. */}
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-ink-muted tabular-nums sm:text-sm">
                      {priceFrom(product)}
                      <span className="rounded bg-surface-2 px-1.5 text-xs whitespace-nowrap">
                        Qté <span className="font-semibold text-ink">{stockOf(product)}</span>
                      </span>
                    </span>
                  </span>
                </button>
                <span className="flex shrink-0 gap-1.5 sm:gap-2">{actions(product)}</span>
              </li>
            ))}
            {rows?.length === 0 ? <li className="p-6 text-ink-muted">Aucun produit.</li> : null}
          </ul>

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
      <EditDialog open={detail !== undefined} title={detail?.name ?? "Stock"} size="md" onClose={() => setOpened(null)}>
        {detail ? (
          <div className="space-y-4">
            <StockVariants productId={detail.id} sheetHref={sheetHref(detail.id)} />
            <div className="flex flex-wrap justify-end gap-2">{actions(detail)}</div>
          </div>
        ) : null}
      </EditDialog>
    </div>
  );
}

// Le prix le plus bas en vente, neuf ou occasion.
const priceFrom = (product: AdminProductRow) => {
  const prices = [product.newStock > 0 ? product.newPrice : null, product.usedPrice].filter((price): price is number => price != null);
  const price = prices.length > 0 ? Math.min(...prices) : product.newPrice;
  return price == null ? "—" : formatPrice(price);
};

const stockOf = (product: AdminProductRow) => product.newStock + product.refurbishedAvailable;

// Les boutons au bout d'un produit : un carré sur téléphone, avec son mot ensuite.
const ACTION = "btn-small size-10 p-0 sm:size-auto sm:px-3 sm:py-1.5";
const PENCIL = "M4 20h4L19 9l-4-4L4 16v4zM13.5 6.500l4 4";
const TRASH = "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6";

function Icon({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 sm:hidden" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

// Une liste déroulante compacte : les filtres tiennent sur une ligne.
function Select({ label, value, options, onChange }: { label: string; value: string; options: readonly (readonly [string, string])[]; onChange: (value: string) => void }) {
  return (
    <label className="min-w-0">
      <span className="sr-only">{label}</span>
      <select className="input min-h-10 w-full py-1 text-sm sm:w-auto" value={value} onChange={(event) => onChange(event.target.value)}>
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
    <span className="relative size-12 shrink-0 sm:size-14 overflow-hidden rounded-lg bg-surface-2">
      <ProductImage src={src} alt="" sizes="56px" className="p-0.5" />
    </span>
  );
}
