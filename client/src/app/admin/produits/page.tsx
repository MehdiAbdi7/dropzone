"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import ProductImage from "@/components/ui/ProductImage";
import { useAdminProductsQuery } from "@/features/admin/api/productsApi";
import { useBrandsQuery, useCategoriesQuery } from "@/features/admin/api/catalogApi";
import EditDialog from "@/features/admin/products/EditDialog";
import StockVariants from "@/features/admin/products/StockVariants";
import { formatPrice } from "@/lib/format";
import { CanEdit } from "@/features/admin/ReadOnly";

// Un tri toujours visible, en quatre mots.
const SORT_OPTIONS = [
  ["recent", "Récents"],
  ["name-asc", "A à Z"],
  ["price-asc", "Prix ↑"],
  ["price-desc", "Prix ↓"],
] as const;

export default function AdminProductsPage() {
  return (
    <Suspense>
      <Stock />
    </Suspense>
  );
}

// La recherche, les filtres, le tri, la page et le détail ouvert vivent dans l'adresse (11/12) : le retour depuis une
// fiche produit ramène exactement ici.
function Stock() {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [status, setStatus] = useState(params.get("statut") ?? "");
  const [category, setCategory] = useState(params.get("categorie") ?? "");
  const [brand, setBrand] = useState<number | null>(Number(params.get("marque")) || null);
  const [sort, setSort] = useState<(typeof SORT_OPTIONS)[number][0]>(SORT_OPTIONS.find(([value]) => value === params.get("tri"))?.[0] ?? "recent");
  // Le produit dont on regarde le détail du stock.
  const [opened, setOpened] = useState<number | null>(Number(params.get("detail")) || null);
  const [page, setPage] = useState(Number(params.get("page")) || 1);

  const query = new URLSearchParams(
    Object.entries({ q, statut: status, categorie: category, marque: brand, tri: sort === "recent" ? "" : sort, page: page > 1 ? page : "", detail: opened })
      .filter(([, value]) => value)
      .map(([key, value]) => [key, String(value)]),
  ).toString();
  const here = query ? `/admin/produits?${query}` : "/admin/produits";
  useEffect(() => {
    window.history.replaceState(null, "", here);
  }, [here]);
  const sheetHref = (id: number) => `/admin/produits/${id}?retour=${encodeURIComponent(here)}`;

  const { data, isFetching, error, refetch } = useAdminProductsQuery({
    q: q || undefined,
    status: status || undefined,
    category: category || undefined,
    brand: brand ?? undefined,
    sort,
    page,
  });
  const { data: categories, error: categoriesError } = useCategoriesQuery();
  const { data: brands, error: brandsError } = useBrandsQuery();
  const selectedCategory = categories?.find((item) => item.slug === category);
  // La fenêtre des filtres : le nombre de filtres actifs s'affiche sur le bouton.
  const [filtersOpen, setFiltersOpen] = useState(false);
  const activeFilters = status ? 1 : 0;
  const categoryBrands = brands?.filter((item) => item.categoryId === selectedCategory?.id) ?? [];
  const detail = data?.data.find((product) => product.id === opened);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl">Stock</h1>
        <CanEdit>
          <Link href="/admin/produits/nouveau" className="btn btn-primary">
            Nouveau produit
          </Link>
        </CanEdit>
      </div>

      {/* Un champ de recherche et un bouton « Filtres » : tout le reste est dans une fenêtre (refonte du 18/11). */}
      <div className="flex flex-wrap gap-3">
        <label className="min-w-60 flex-1">
          <span className="sr-only">Chercher un produit</span>
          <input
            className="input"
            type="search"
            placeholder="Nom, référence ou IMEI…"
            value={q}
            onChange={(event) => {
              setQ(event.target.value);
              setPage(1);
            }}
          />
        </label>
        <button type="button" className="btn btn-secondary" onClick={() => setFiltersOpen(true)}>
          Filtres{activeFilters > 0 ? ` (${activeFilters})` : ""}
        </button>
      </div>

      {/* Les catégories toujours sous la main : le geste le plus courant pour retrouver un produit. */}
      <div className="space-y-2">
        {categoriesError ? <p className="field-error">Impossible de charger les catégories.</p> : null}
        <div role="group" aria-label="Catégorie" className="segmented">
          <button
            type="button"
            aria-pressed={!category}
            onClick={() => {
              setCategory("");
              setBrand(null);
              setPage(1);
            }}
          >
            Toutes
          </button>
          {categories?.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={category === item.slug}
              onClick={() => {
                setCategory(category === item.slug ? "" : item.slug);
                setBrand(null);
                setPage(1);
              }}
            >
              {item.name}
            </button>
          ))}
        </div>
        {brandsError ? <p className="field-error">Impossible de charger les marques.</p> : null}
        {/* La marque vient après la catégorie : seulement ses marques à elle. */}
        {categoryBrands.length > 0 ? (
          <div role="group" aria-label="Marque" className="segmented">
            <button
              type="button"
              aria-pressed={brand === null}
              onClick={() => {
                setBrand(null);
                setPage(1);
              }}
            >
              Toutes les marques
            </button>
            {categoryBrands.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={brand === item.id}
                onClick={() => {
                  setBrand(brand === item.id ? null : item.id);
                  setPage(1);
                }}
              >
                {item.name}
              </button>
            ))}
          </div>
        ) : null}
        <div role="group" aria-label="Trier" className="segmented">
          {SORT_OPTIONS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={sort === value}
              onClick={() => {
                setSort(value);
                setPage(1);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <EditDialog open={filtersOpen} title="Filtres" size="sm" onClose={() => setFiltersOpen(false)}>
        <div className="space-y-5">
          <div className="grid gap-3">
              <label>
                <span className="sr-only">Statut</span>
                <select
                  className="input"
                  value={status}
                  onChange={(event) => {
                    setStatus(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Tous les statuts</option>
                  <option value="published">Publiés</option>
                  <option value="draft">Brouillons</option>
                </select>
              </label>
          </div>
        </div>
      </EditDialog>

      {error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm">
          <p>Impossible de charger les produits. Vérifiez la connexion puis réessayez.</p>
          <button type="button" className="btn btn-secondary btn-small" onClick={() => refetch()}>
            Réessayer
          </button>
        </div>
      ) : null}

      {/* Un tableau sur PC, des cartes deux par deux sur téléphone ; le détail de chaque variante s'ouvre dans une fenêtre. */}
      <ul className="grid grid-cols-2 gap-2 lg:hidden" aria-busy={isFetching}>
        {data?.data.map((product) => (
          <li key={product.id} className="card flex min-w-0 flex-col gap-2 p-2">
            <Link href={sheetHref(product.id)} className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="relative aspect-square w-full overflow-hidden rounded-lg bg-surface-2">
                <ProductImage src={product.image} alt="" sizes="45vw" />
              </span>
              <span className="line-clamp-2 text-sm leading-snug font-semibold">{product.name}</span>
              {product.status === "published" ? null : <span className="badge badge-out self-start">Brouillon</span>}
            </Link>
            <div className="space-y-1">
              <StockRow label="Neuf" quantity={product.newStock} price={product.newPrice} />
              <StockRow label="Occasion" quantity={product.refurbishedAvailable} price={product.usedPrice} />
            </div>
            <button type="button" className="btn btn-secondary btn-small w-full" onClick={() => setOpened(product.id)}>
              Détail
            </button>
          </li>
        ))}
        {data && data.data.length === 0 ? <li className="card col-span-2 p-6 text-ink-muted">Aucun produit.</li> : null}
      </ul>

      <div className="card hidden overflow-x-auto lg:block" aria-busy={isFetching}>
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Produit</th>
              <th scope="col">Catégorie</th>
              <th scope="col">Neuf</th>
              <th scope="col">Occasion</th>
              <th scope="col" className="text-right">Total</th>
              <th scope="col">
                <span className="sr-only">Détail</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {data?.data.map((product) => (
                <tr key={product.id}>
                  <td>
                    <Link href={sheetHref(product.id)} className="flex items-center gap-3 font-semibold hover:text-blue-ink">
                      <span className="relative size-11 shrink-0 overflow-hidden rounded-md bg-surface-2">
                        <ProductImage src={product.image} alt="" sizes="44px" />
                      </span>
                      {product.name}
                      {product.status === "published" ? null : <span className="badge badge-out">Brouillon</span>}
                    </Link>
                  </td>
                  <td>{product.category.name}</td>
                  <td>
                    <StockCell quantity={product.newStock} price={product.newPrice} />
                  </td>
                  <td>
                    <StockCell quantity={product.refurbishedAvailable} price={product.usedPrice} />
                  </td>
                  <td className="text-right font-display font-bold tabular-nums">{product.newStock + product.refurbishedAvailable}</td>
                  <td className="text-right">
                    <button type="button" className="btn btn-secondary btn-small" onClick={() => setOpened(product.id)}>
                      Détail
                    </button>
                  </td>
                </tr>
            ))}
          </tbody>
        </table>
        {data && data.data.length === 0 ? <p className="p-6 text-ink-muted">Aucun produit.</p> : null}
      </div>

      <EditDialog open={detail !== undefined} title={detail?.name ?? "Stock"} size="md" onClose={() => setOpened(null)}>
        {detail ? (
          <div className="space-y-4 p-4">
            <StockVariants productId={detail.id} />
            <Link href={sheetHref(detail.id)} className="btn btn-primary w-full">
              Ouvrir la fiche
            </Link>
          </div>
        ) : null}
      </EditDialog>

      {data && data.pagination.pages > 1 ? (
        <div className="flex items-center justify-center gap-3">
          <button type="button" className="btn btn-secondary btn-small" disabled={page === 1} onClick={() => setPage(page - 1)}>
            Précédente
          </button>
          <p className="text-sm">
            Page {data.pagination.page} sur {data.pagination.pages}
          </p>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            disabled={page >= data.pagination.pages}
            onClick={() => setPage(page + 1)}
          >
            Suivante
          </button>
        </div>
      ) : null}
    </div>
  );
}

// La quantité et le prix d'un état, côte à côte ; « — » quand il n'y en a pas.
function StockCell({ quantity, price }: { quantity: number; price: number | null | undefined }) {
  return (
    <span className="flex flex-col">
      <span className={`font-display font-bold tabular-nums ${quantity === 0 ? "text-ink-muted" : ""}`}>{quantity} en stock</span>
      <span className="text-xs text-ink-muted tabular-nums">{price == null ? "—" : `dès ${formatPrice(price)}`}</span>
    </span>
  );
}

// La même chose sur une carte de téléphone, deux fois moins large : l'état et la quantité, le prix dessous.
function StockRow({ label, quantity, price }: { label: string; quantity: number; price: number | null | undefined }) {
  return (
    <div className={`rounded-lg bg-surface-2 px-2 py-1 ${quantity === 0 ? "text-ink-muted" : ""}`}>
      <p className="flex items-baseline justify-between gap-1 text-xs">
        {label}
        <span className="font-display text-sm font-bold tabular-nums">{quantity}</span>
      </p>
      <p className="text-xs text-ink-muted tabular-nums">{price == null ? "—" : `dès ${formatPrice(price)}`}</p>
    </div>
  );
}
