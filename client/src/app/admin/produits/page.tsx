"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import ProductImage from "@/components/ui/ProductImage";
import { useAdminProductsQuery, type AdminProductFilters, type AdminProductRow } from "@/features/admin/api/productsApi";
import { useBrandsQuery, useCategoriesQuery } from "@/features/admin/api/catalogApi";
import StockExportButton from "@/features/admin/catalog/export/StockExportButton";
import EditDialog from "@/features/admin/products/EditDialog";
import StockVariants from "@/features/admin/products/StockVariants";
import { CanEdit, useCanEdit } from "@/features/admin/ReadOnly";
import { formatPrice } from "@/lib/format";

// Ce qu'on affiche : tout, ou seulement ce qui demande un geste.
const VIEWS = [
  ["", "Tous les produits", {}],
  ["low", "Stock bas", { stock: "low" }],
  ["out", "Ruptures", { stock: "out" }],
  ["incomplete", "À compléter", { incomplete: "1" }],
  ["draft", "Brouillons", { status: "draft" }],
] as const satisfies readonly (readonly [string, string, AdminProductFilters])[];

const CONDITIONS = [
  ["", "Neuf et occasion"],
  ["new", "Neuf"],
  ["refurbished", "Occasion"],
] as const;

const SORTS = [
  ["recent", "Plus récents"],
  ["stocked-desc", "Derniers arrivés"],
  ["name-asc", "Nom, A à Z"],
  ["price-asc", "Prix croissant"],
  ["price-desc", "Prix décroissant"],
] as const;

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
  const [view, setView] = useState<string>(VIEWS.find(([value]) => value === params.get("vue"))?.[0] ?? "");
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
  const { data, isFetching, error, refetch } = useAdminProductsQuery({ ...scope, ...VIEWS.find(([value]) => value === view)?.[2], sort, page });
  const canEdit = useCanEdit();
  const { data: categories, error: categoriesError } = useCategoriesQuery();
  const { data: brands, error: brandsError } = useBrandsQuery();
  const selectedCategory = categories?.find((item) => item.slug === category);
  const categoryBrands = brands?.filter((item) => item.categoryId === selectedCategory?.id) ?? [];
  const detail = data?.data.find((product) => product.id === opened);
  // La création reprend la catégorie et la marque affichées (le formulaire les veut toutes les deux).
  const newHref = selectedCategory && brand ? `/admin/produits/nouveau?categorie=${selectedCategory.id}&marque=${brand}` : "/admin/produits/nouveau";

  return (
    <div className="space-y-3">
      {/* Le titre est déjà dit par le sous-onglet « Stock » : la hauteur va aux produits. */}
      <h1 className="sr-only">Stock</h1>

      <div className="flex flex-wrap items-center gap-2">
        <label className="min-w-52 flex-1">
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
        <StockExportButton scope={{ categoryId: selectedCategory?.id, brandId: brand ?? undefined }} />
        <CanEdit>
          <Link href={newHref} className="btn btn-primary">
            + Nouveau
          </Link>
        </CanEdit>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <Select
          label="Catégorie"
          value={category}
          options={[["", "Toutes les catégories"], ...(categories ?? []).map((item) => [item.slug, item.name] as const)]}
          onChange={(slug) => {
            setCategory(slug);
            setBrand(null);
            setPage(1);
          }}
        />
        {categoryBrands.length > 0 ? (
          <Select
            label="Marque"
            value={brand === null ? "" : String(brand)}
            options={[["", "Toutes les marques"], ...categoryBrands.map((item) => [String(item.id), item.name] as const)]}
            onChange={(id) => {
              setBrand(Number(id) || null);
              setPage(1);
            }}
          />
        ) : null}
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
      {categoriesError || brandsError ? <p className="field-error">Impossible de charger les catégories ou les marques.</p> : null}

      {error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm">
          <p>Impossible de charger les produits. Vérifiez la connexion puis réessayez.</p>
          <button type="button" className="btn btn-secondary btn-small" onClick={() => refetch()}>
            Réessayer
          </button>
        </div>
      ) : null}

      {/* Un tableau sur PC, une ligne compacte sur téléphone. Toucher un produit montre son stock par variante. */}
      <ul className="space-y-2 lg:hidden" aria-busy={isFetching}>
        {data?.data.map((product) => (
          <li key={product.id}>
            <button type="button" className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface p-2 text-left" onClick={() => setOpened(product.id)}>
              <Thumbnail src={product.image} />
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-sm leading-snug font-semibold">{product.name}</span>
                <span className="text-xs text-ink-muted tabular-nums">
                  {priceFrom(product)} · {stockOf(product)} en stock
                </span>
              </span>
              <StockBadge product={product} />
            </button>
          </li>
        ))}
        {data && data.data.length === 0 ? <li className="p-6 text-ink-muted">Aucun produit.</li> : null}
      </ul>

      <div className="hidden overflow-x-auto rounded-xl border border-line bg-surface lg:block" aria-busy={isFetching}>
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Produit</th>
              <th scope="col" className="text-right">Prix</th>
              <th scope="col" className="text-right">Stock</th>
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {data?.data.map((product) => (
              <tr key={product.id} className="cursor-pointer transition-colors hover:bg-surface-2" onClick={() => setOpened(product.id)}>
                <td className="w-full">
                  <span className="flex items-center gap-3">
                    <Thumbnail src={product.image} />
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2 font-semibold">
                        {product.name}
                        <StockBadge product={product} />
                      </span>
                      <span className="block text-xs text-ink-muted">{[product.category.name, product.maker?.name].filter(Boolean).join(" · ")}</span>
                    </span>
                  </span>
                </td>
                <td className="text-right whitespace-nowrap tabular-nums">{priceFrom(product)}</td>
                <td className="text-right font-display font-bold tabular-nums">{stockOf(product)}</td>
                <td>
                  {/* Le clic des actions ne doit pas aussi ouvrir la fenêtre de la ligne. */}
                  <span className="flex justify-end gap-2" onClick={(event) => event.stopPropagation()}>
                    <button type="button" className="btn btn-secondary btn-small" onClick={() => setOpened(product.id)}>
                      Stock
                    </button>
                    <Link href={sheetHref(product.id)} className="btn btn-primary btn-small">
                      {canEdit ? "Modifier" : "Voir"}
                    </Link>
                  </span>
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
              {canEdit ? "Modifier le produit" : "Ouvrir la fiche"}
            </Link>
          </div>
        ) : null}
      </EditDialog>

      {data && data.pagination.pages > 1 ? (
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
  );
}

// Le prix le plus bas en vente, neuf ou occasion.
const priceFrom = (product: AdminProductRow) => {
  const prices = [product.newStock > 0 ? product.newPrice : null, product.usedPrice].filter((price): price is number => price != null);
  const price = prices.length > 0 ? Math.min(...prices) : product.newPrice;
  return price == null ? "—" : formatPrice(price);
};

const stockOf = (product: AdminProductRow) => product.newStock + product.refurbishedAvailable;

// Une liste déroulante compacte : la barre tient sur une ligne au lieu d'une rangée de boutons par filtre.
function Select({ label, value, options, onChange }: { label: string; value: string; options: readonly (readonly [string, string])[]; onChange: (value: string) => void }) {
  return (
    <label className="min-w-0">
      <span className="sr-only">{label}</span>
      <select className="input w-full sm:w-auto" value={value} onChange={(event) => onChange(event.target.value)}>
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
    <span className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-surface-2">
      <ProductImage src={src} alt="" sizes="56px" className="p-0.5" />
    </span>
  );
}

// Seulement ce qui demande un geste : un produit en ordre n'a pas d'étiquette.
function StockBadge({ product }: { product: AdminProductRow }) {
  const badge =
    stockOf(product) === 0
      ? ["Rupture", "bg-red-soft text-red"]
      : product.lowStock
        ? ["Stock bas", "bg-amber-soft text-ink"]
        : product.status !== "published"
          ? ["Brouillon", "bg-surface-2 text-ink-muted"]
          : null;
  return badge ? <span className={`badge shrink-0 whitespace-nowrap ${badge[1]}`}>{badge[0]}</span> : null;
}
