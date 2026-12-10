"use client";

import Link from "next/link";
import { Fragment, useState } from "react";
import ProductImage from "@/components/ui/ProductImage";
import { useAdminProductsQuery } from "@/features/admin/api/productsApi";
import { useBrandsQuery, useCategoriesQuery } from "@/features/admin/api/catalogApi";
import EditDialog from "@/features/admin/products/EditDialog";
import StockVariants from "@/features/admin/products/StockVariants";
import { formatPrice } from "@/lib/format";
import { CanEdit } from "@/features/admin/ReadOnly";

const SORT_OPTIONS = [
  ["recent", "Plus récents"],
  ["name-asc", "Nom : A à Z"],
  ["name-desc", "Nom : Z à A"],
  ["price-asc", "Prix : croissant"],
  ["price-desc", "Prix : décroissant"],
] as const;

export default function AdminProductsPage() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [brand, setBrand] = useState<number | null>(null);
  const [sort, setSort] = useState<(typeof SORT_OPTIONS)[number][0]>("recent");
  // Le produit dont on regarde le détail du stock.
  const [opened, setOpened] = useState<number | null>(null);
  const toggle = (id: number) => setOpened((current) => (current === id ? null : id));
  const [page, setPage] = useState(1);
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
  const activeFilters = [status, brand !== null, sort !== "recent"].filter(Boolean).length;
  const categoryBrands = brands?.filter((item) => item.categoryId === selectedCategory?.id) ?? [];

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
            placeholder="Nom, SKU ou référence…"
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
        <div className="chip-scroll">
          <button
            type="button"
            className={`btn btn-small shrink-0 ${category ? "btn-outline" : "btn-primary"}`}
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
              className={`btn btn-small shrink-0 ${category === item.slug ? "btn-primary" : "btn-outline"}`}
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
      </div>

      <EditDialog open={filtersOpen} title="Filtres et tri" size="sm" onClose={() => setFiltersOpen(false)}>
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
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
              <label>
                <span className="sr-only">Trier les produits</span>
                <select
                  className="input"
                  value={sort}
                  onChange={(event) => {
                    setSort(SORT_OPTIONS.find(([value]) => value === event.target.value)?.[0] ?? "recent");
                    setPage(1);
                  }}
                >
                  {SORT_OPTIONS.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
          </div>
          {selectedCategory ? (
            <div className="space-y-2">
              <p className="text-sm font-semibold">Filtrer par marque</p>
              {brandsError ? <p className="field-error">Impossible de charger les marques.</p> : null}
              <div className="chip-scroll">
                <button
                  type="button"
                  className={`btn btn-small shrink-0 ${brand === null ? "btn-primary" : "btn-outline"}`}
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
                    className={`btn btn-small shrink-0 ${brand === item.id ? "btn-primary" : "btn-outline"}`}
                    aria-pressed={brand === item.id}
                    onClick={() => {
                      setBrand((current) => (current === item.id ? null : item.id));
                      setPage(1);
                    }}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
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

      {/* Un tableau sur PC, des cartes sur téléphone ; les deux s'ouvrent sur le détail de chaque variante. */}
      <ul className="space-y-2 lg:hidden" aria-busy={isFetching}>
        {data?.data.map((product) => (
          <li key={product.id} className="card space-y-3 p-3">
            <Link href={`/admin/produits/${product.id}`} className="flex min-w-0 items-center gap-3">
              <span className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-surface-2">
                <ProductImage src={product.image} alt="" sizes="64px" />
              </span>
              <span className="min-w-0">
                <span className="block truncate font-semibold">{product.name}</span>
                <span className="block truncate text-xs text-ink-muted">{product.category.name}</span>
                {product.status === "published" ? null : <span className="badge badge-out">Brouillon</span>}
              </span>
            </Link>
            <div className="grid grid-cols-2 gap-2">
              <StockCell label="Neuf" quantity={product.newStock} price={product.newPrice} />
              <StockCell label="Occasion" quantity={product.refurbishedAvailable} price={product.usedPrice} />
            </div>
            <button type="button" className="btn btn-secondary btn-small w-full" aria-expanded={opened === product.id} onClick={() => toggle(product.id)}>
              {opened === product.id ? "Masquer le détail" : "Voir le détail"}
            </button>
            {opened === product.id ? <StockVariants productId={product.id} /> : null}
          </li>
        ))}
        {data && data.data.length === 0 ? <li className="card p-6 text-ink-muted">Aucun produit.</li> : null}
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
              <Fragment key={product.id}>
                <tr>
                  <td>
                    <Link href={`/admin/produits/${product.id}`} className="flex items-center gap-3 font-semibold hover:text-blue-ink">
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
                    <button type="button" className="btn btn-secondary btn-small" aria-expanded={opened === product.id} onClick={() => toggle(product.id)}>
                      {opened === product.id ? "Masquer" : "Détail"}
                    </button>
                  </td>
                </tr>
                {opened === product.id ? (
                  <tr>
                    <td colSpan={6}>
                      <StockVariants productId={product.id} />
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            ))}
          </tbody>
        </table>
        {data && data.data.length === 0 ? <p className="p-6 text-ink-muted">Aucun produit.</p> : null}
      </div>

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
function StockCell({ label, quantity, price }: { label?: string; quantity: number; price: number | null | undefined }) {
  return (
    <span className={`flex flex-col ${label ? "rounded-lg border border-line bg-surface-2 p-2" : ""}`}>
      {label ? <span className="text-xs text-ink-muted">{label}</span> : null}
      <span className={`font-display font-bold tabular-nums ${quantity === 0 ? "text-ink-muted" : ""}`}>{quantity} en stock</span>
      <span className="text-xs text-ink-muted tabular-nums">{price == null ? "—" : `dès ${formatPrice(price)}`}</span>
    </span>
  );
}
