"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import ProductImage from "@/components/ui/ProductImage";
import { useAdminProductSummaryQuery, useAdminProductsQuery, type AdminProductFilters, type AdminProductRow, type AdminProductSummary } from "@/features/admin/api/productsApi";
import { useBrandsQuery, useCategoriesQuery } from "@/features/admin/api/catalogApi";
import StockExportButton from "@/features/admin/catalog/export/StockExportButton";
import { Cost } from "@/features/admin/costs/CostGuard";
import EditDialog from "@/features/admin/products/EditDialog";
import StockVariants from "@/features/admin/products/StockVariants";
import { CanEdit } from "@/features/admin/ReadOnly";
import { formatPrice } from "@/lib/format";

// Les compteurs du haut servent aussi de filtre : chacun ajoute sa condition à la recherche en cours.
const VIEWS = [
  { key: "", label: "Tous", count: (s: AdminProductSummary) => s.all, filters: {} },
  { key: "in", label: "En stock", count: (s: AdminProductSummary) => s.inStock, filters: { stock: "in" } },
  { key: "out", label: "Rupture", count: (s: AdminProductSummary) => s.out, filters: { stock: "out" } },
  { key: "draft", label: "Brouillons", count: (s: AdminProductSummary) => s.drafts, filters: { status: "draft" } },
  { key: "incomplete", label: "À compléter", count: (s: AdminProductSummary) => s.incomplete, filters: { incomplete: "1" } },
] satisfies { key: string; label: string; count: (s: AdminProductSummary) => number; filters: AdminProductFilters }[];

const CONDITIONS = [
  ["", "Tous les états"],
  ["new", "Neuf"],
  ["refurbished", "Occasion"],
] as const;

const SORTS = [
  ["recent", "Récents"],
  ["stocked-desc", "Arrivés"],
  ["name-asc", "A à Z"],
  ["price-asc", "Prix ↑"],
  ["price-desc", "Prix ↓"],
] as const;

// La date de la colonne « Entrée » : courte, le tableau doit tenir dans la largeur.
const shortDate = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit" });

export default function AdminProductsPage() {
  return (
    <Suspense>
      <Stock />
    </Suspense>
  );
}

// La liste unique du stock (20/12). La recherche, les filtres, le tri, la page et le détail ouvert vivent dans l'adresse
// (11/12) : le retour depuis une fiche produit ramène exactement ici.
function Stock() {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [view, setView] = useState<string>(VIEWS.find((item) => item.key === params.get("vue"))?.key ?? "");
  const [condition, setCondition] = useState<(typeof CONDITIONS)[number][0]>(CONDITIONS.find(([value]) => value === params.get("etat"))?.[0] ?? "");
  const [category, setCategory] = useState(params.get("categorie") ?? "");
  const [brand, setBrand] = useState<number | null>(Number(params.get("marque")) || null);
  const [sort, setSort] = useState<(typeof SORTS)[number][0]>(SORTS.find(([value]) => value === params.get("tri"))?.[0] ?? "recent");
  // Le produit dont on regarde le détail du stock.
  const [opened, setOpened] = useState<number | null>(Number(params.get("detail")) || null);
  const [page, setPage] = useState(Number(params.get("page")) || 1);

  const query = new URLSearchParams(
    Object.entries({ q, vue: view, etat: condition, categorie: category, marque: brand, tri: sort === "recent" ? "" : sort, page: page > 1 ? page : "", detail: opened })
      .filter(([, value]) => value)
      .map(([key, value]) => [key, String(value)]),
  ).toString();
  const here = query ? `/admin/produits?${query}` : "/admin/produits";
  useEffect(() => {
    window.history.replaceState(null, "", here);
  }, [here]);
  // Toujours un « ? » : le détail y ajoute `&liste=`.
  const sheetHref = (id: number) => `/admin/produits/${id}?retour=${encodeURIComponent(here)}`;

  const scope: AdminProductFilters = { q: q || undefined, category: category || undefined, brand: brand ?? undefined, condition: condition || undefined };
  const { data, isFetching, error, refetch } = useAdminProductsQuery({ ...scope, ...VIEWS.find((item) => item.key === view)?.filters, sort, page });
  const { data: summary } = useAdminProductSummaryQuery(scope);
  const { data: categories, error: categoriesError } = useCategoriesQuery();
  const { data: brands, error: brandsError } = useBrandsQuery();
  const selectedCategory = categories?.find((item) => item.slug === category);
  const categoryBrands = brands?.filter((item) => item.categoryId === selectedCategory?.id) ?? [];
  const detail = data?.data.find((product) => product.id === opened);
  // La création reprend la catégorie et la marque affichées (le formulaire les veut toutes les deux).
  const newHref = selectedCategory && brand ? `/admin/produits/nouveau?categorie=${selectedCategory.id}&marque=${brand}` : "/admin/produits/nouveau";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl">Stock</h1>
        <div className="flex flex-wrap gap-2">
          {/* L'export part de la catégorie et de la marque affichées. */}
          <StockExportButton scope={{ categoryId: selectedCategory?.id, brandId: brand ?? undefined }} />
          <CanEdit>
            <Link href={newHref} className="btn btn-primary">
              Nouveau produit
            </Link>
          </CanEdit>
        </div>
      </div>

      <label className="block">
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

      <div role="group" aria-label="Que regarder" className="segmented">
        {VIEWS.map((item) => (
          <button
            key={item.key}
            type="button"
            aria-pressed={view === item.key}
            onClick={() => {
              setView(item.key);
              setPage(1);
            }}
          >
            {item.label}
            {summary ? <span className="ml-1 tabular-nums opacity-70">{item.count(summary)}</span> : null}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {categoriesError ? <p className="field-error">Impossible de charger les catégories.</p> : null}
        {categories ? (
          <div role="group" aria-label="Catégorie" className="segmented">
            {[{ slug: "", name: "Toutes" }, ...categories].map((item) => (
              <button
                key={item.slug}
                type="button"
                aria-pressed={category === item.slug}
                onClick={() => {
                  setCategory(item.slug);
                  setBrand(null);
                  setPage(1);
                }}
              >
                {item.name}
              </button>
            ))}
          </div>
        ) : null}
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
        <div className="flex flex-wrap gap-2">
          <div role="group" aria-label="État" className="segmented">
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
                {label}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Trier" className="segmented">
            {SORTS.map(([value, label]) => (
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
      </div>

      {summary ? <StockValue summary={summary} /> : null}

      {error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm">
          <p>Impossible de charger les produits. Vérifiez la connexion puis réessayez.</p>
          <button type="button" className="btn btn-secondary btn-small" onClick={() => refetch()}>
            Réessayer
          </button>
        </div>
      ) : null}

      {/* Un tableau sur PC, une ligne compacte par produit sur téléphone ; le détail des variantes s'ouvre dans une fenêtre. */}
      <ul className="space-y-2 lg:hidden" aria-busy={isFetching}>
        {data?.data.map((product) => (
          <li key={product.id}>
            <button type="button" className="card flex w-full items-center gap-3 p-2 text-left" onClick={() => setOpened(product.id)}>
              <span className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-surface-2">
                <ProductImage src={product.image} alt="" sizes="56px" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-sm leading-snug font-semibold">{product.name}</span>
                <span className="text-xs text-ink-muted tabular-nums">
                  Neuf {product.newStock} · Occasion {product.refurbishedAvailable}
                </span>
              </span>
              <StockBadge product={product} />
            </button>
          </li>
        ))}
        {data && data.data.length === 0 ? <li className="card p-6 text-ink-muted">Aucun produit.</li> : null}
      </ul>

      <div className="card hidden overflow-x-auto lg:block" aria-busy={isFetching}>
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Produit</th>
              <th scope="col">Neuf</th>
              <th scope="col">Occasion</th>
              <th scope="col" className="text-right">Total</th>
              <th scope="col">Entrée</th>
              <th scope="col">
                <span className="sr-only">Détail</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {data?.data.map((product) => (
              <tr key={product.id} className="cursor-pointer" onClick={() => setOpened(product.id)}>
                <td>
                  <span className="flex items-center gap-3">
                    <span className="relative size-11 shrink-0 overflow-hidden rounded-md bg-surface-2">
                      <ProductImage src={product.image} alt="" sizes="44px" />
                    </span>
                    <span className="min-w-0">
                      <Link href={sheetHref(product.id)} className="font-semibold hover:text-blue-ink" onClick={(event) => event.stopPropagation()}>
                        {product.name}
                      </Link>
                      <span className="block text-xs text-ink-muted">{[product.category.name, product.maker?.name].filter(Boolean).join(" · ")}</span>
                    </span>
                    <StockBadge product={product} />
                  </span>
                </td>
                <td>
                  <StockCell quantity={product.newStock} price={product.newPrice} />
                </td>
                <td>
                  <StockCell quantity={product.refurbishedAvailable} price={product.usedPrice} />
                </td>
                <td className="text-right font-display font-bold tabular-nums">{product.newStock + product.refurbishedAvailable}</td>
                <td className="text-sm whitespace-nowrap text-ink-muted">{product.stockedAt ? shortDate.format(new Date(product.stockedAt)) : "—"}</td>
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
            <StockVariants productId={detail.id} sheetHref={sheetHref(detail.id)} />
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
          <button type="button" className="btn btn-secondary btn-small" disabled={page >= data.pagination.pages} onClick={() => setPage(page + 1)}>
            Suivante
          </button>
        </div>
      ) : null}
    </div>
  );
}

// La valeur du stock affiché. L'achat n'arrive que pour le Gérant, et reste derrière le code des prix d'achat.
function StockValue({ summary }: { summary: AdminProductSummary }) {
  return (
    <p className="text-sm text-ink-muted">
      Valeur du stock à la vente : <span className="font-bold text-ink tabular-nums">{formatPrice(summary.saleValue)}</span>
      {summary.purchaseValue === undefined ? null : (
        <>
          {" · à l'achat : "}
          <Cost label="Valeur d'achat du stock" id="stock-value">
            {formatPrice(summary.purchaseValue)}
          </Cost>
          {summary.unitsWithoutCost ? ` (${summary.unitsWithoutCost} sans prix d'achat, non comptés)` : null}
        </>
      )}
    </p>
  );
}

// La rupture et le brouillon se voient sans ouvrir la ligne.
function StockBadge({ product }: { product: AdminProductRow }) {
  if (product.newStock + product.refurbishedAvailable === 0) return <span className="badge badge-out shrink-0">Rupture</span>;
  if (product.status !== "published") return <span className="badge badge-out shrink-0">Brouillon</span>;
  return null;
}

// La quantité et le prix d'un état, côte à côte ; « — » quand il n'y en a pas.
function StockCell({ quantity, price }: { quantity: number; price: number | null | undefined }) {
  return (
    <span className="flex flex-col whitespace-nowrap">
      <span className={`font-display font-bold tabular-nums ${quantity === 0 ? "text-ink-muted" : ""}`}>{quantity} en stock</span>
      <span className="text-xs text-ink-muted tabular-nums">{price == null ? "—" : `dès ${formatPrice(price)}`}</span>
    </span>
  );
}
