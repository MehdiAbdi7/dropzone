"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import ProductImage from "@/components/ui/ProductImage";
import { useCategoriesQuery } from "@/features/admin/api/catalogApi";
import { useAdminProductsQuery, type AdminProductRow } from "@/features/admin/api/productsApi";
import BrandImagesSection from "@/features/admin/personalization/BrandImagesSection";

// Les fiches à montrer : toutes, celles à compléter (ce qui demande un geste), ou les complètes.
const STATES = [
  ["", "Toutes"],
  ["incomplete", "À compléter"],
  ["complete", "Complètes"],
] as const;
type State = (typeof STATES)[number][0];

export default function VitrinePage() {
  return (
    <Suspense>
      <Vitrine />
    </Suspense>
  );
}

// L'onglet Vitrine (20/12, demande de Mehdi : séparer la présentation du stock) : ce que le client voit de chaque produit,
// pour l'admin. Deux parties : les fiches (photo, nom, ce qui manque) et les images des rayons (logos, couvertures et
// photos des modèles, venues de la Personnalisation). Les choix vivent dans l'adresse : le retour d'une fiche ramène ici.
function Vitrine() {
  const params = useSearchParams();
  const [part, setPart] = useState<"fiches" | "images">(params.get("partie") === "images" ? "images" : "fiches");
  const [q, setQ] = useState(params.get("q") ?? "");
  const [category, setCategory] = useState(params.get("categorie") ?? "");
  const [state, setState] = useState<State>(STATES.find(([value]) => value === params.get("etat"))?.[0] ?? "");
  const [page, setPage] = useState(Number(params.get("page")) || 1);
  const query = { partie: part === "images" ? part : "", q, categorie: category, etat: state, page: page > 1 ? String(page) : "" };
  const here = `/admin/vitrine?${new URLSearchParams(Object.entries(query).filter(([, value]) => value !== "")).toString()}`;
  useEffect(() => {
    window.history.replaceState(null, "", here);
  }, [here]);
  // Un filtre changé repart de la première page.
  const reset = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Vitrine</h1>
      <div role="group" aria-label="Partie de la vitrine" className="segmented">
        <button type="button" aria-pressed={part === "fiches"} onClick={() => setPart("fiches")}>
          Fiches produits
        </button>
        <button type="button" aria-pressed={part === "images"} onClick={() => setPart("images")}>
          Logos, séries et modèles
        </button>
      </div>
      {part === "images" ? (
        <BrandImagesSection />
      ) : (
        <Sheets
          q={q}
          category={category}
          state={state}
          page={page}
          here={here}
          onSearch={reset(setQ)}
          onCategory={reset(setCategory)}
          onState={reset(setState)}
          onPage={setPage}
        />
      )}
    </div>
  );
}

function Sheets({
  q,
  category,
  state,
  page,
  here,
  onSearch,
  onCategory,
  onState,
  onPage,
}: {
  q: string;
  category: string;
  state: State;
  page: number;
  here: string;
  onSearch: (q: string) => void;
  onCategory: (slug: string) => void;
  onState: (state: State) => void;
  onPage: (page: number) => void;
}) {
  const { data: categories = [] } = useCategoriesQuery();
  const { data, isFetching, error, refetch } = useAdminProductsQuery({
    q: q || undefined,
    category: category || undefined,
    showcase: state || undefined,
    sort: "name-asc",
    page,
  });
  const total = data?.pagination.total;
  return (
    <div className="space-y-3">
      <label className="block">
        <span className="sr-only">Chercher une fiche</span>
        <input className="input" type="search" placeholder="Chercher une fiche…" value={q} onChange={(event) => onSearch(event.target.value)} />
      </label>
      {/* La catégorie, puis l'état de la fiche : deux rangées de pilules, comme dans « Logos, séries et modèles ». */}
      <div role="group" aria-label="Catégorie" className="segmented">
        <button type="button" aria-pressed={category === ""} onClick={() => onCategory("")}>
          Toutes
        </button>
        {categories.map((item) => (
          <button key={item.id} type="button" aria-pressed={category === item.slug} onClick={() => onCategory(item.slug)}>
            {item.name}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="État de la fiche" className="segmented">
          {STATES.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={state === value} onClick={() => onState(value)}>
              {label}
            </button>
          ))}
        </div>
        {total !== undefined ? (
          <p className="text-sm text-ink-muted tabular-nums">
            {total} fiche{total > 1 ? "s" : ""}
          </p>
        ) : null}
      </div>
      {error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm">
          <p>Impossible de charger les fiches. Vérifiez la connexion puis réessayez.</p>
          <button type="button" className="btn btn-secondary btn-small" onClick={() => refetch()}>
            Réessayer
          </button>
        </div>
      ) : null}
      {/* Une grille de fiches : la photo en grand (c'est ce que le client voit), le nom, la catégorie et ce qui manque. */}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5" aria-busy={isFetching}>
        {data?.data.map((product) => (
          <li key={product.id}>
            <Link
              href={`/admin/produits/${product.id}?retour=${encodeURIComponent(here)}`}
              className="flex h-full flex-col gap-2 rounded-xl border border-line bg-surface p-2 transition-colors hover:border-blue-ink"
            >
              <span className="relative aspect-square overflow-hidden rounded-lg bg-surface-2">
                <ProductImage src={product.image} alt="" sizes="(min-width: 640px) 200px, 45vw" className="p-2" />
              </span>
              <span className="px-1">
                <span className="line-clamp-2 text-sm leading-snug font-semibold">{product.name}</span>
                <span className="block truncate text-xs text-ink-muted">{product.maker?.name ?? product.category.name}</span>
              </span>
              <Missing product={product} />
              <span className="btn btn-secondary btn-small w-full">Modifier</span>
            </Link>
          </li>
        ))}
        {data?.data.length === 0 ? (
          <li className="col-span-full rounded-xl border border-dashed border-line p-6 text-center text-sm text-ink-muted">
            {state === "incomplete" ? "Toutes les fiches sont complètes." : "Aucune fiche."}
          </li>
        ) : null}
      </ul>
      {data && data.pagination.pages > 1 ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-ink-muted tabular-nums">
            Page {data.pagination.page} sur {data.pagination.pages}
          </p>
          <div className="flex gap-2">
            <button type="button" className="btn btn-secondary btn-small" disabled={page === 1} onClick={() => onPage(page - 1)}>
              Précédente
            </button>
            <button type="button" className="btn btn-secondary btn-small" disabled={page >= data.pagination.pages} onClick={() => onPage(page + 1)}>
              Suivante
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

// Une ligne sous la fiche : ce qui manque (pastille orange), ou « Complète » (pastille verte).
function Missing({ product }: { product: AdminProductRow }) {
  const missing = product.missing ?? [];
  const done = missing.length === 0;
  return (
    <span className="mt-auto flex items-start gap-1.5 px-1 text-xs text-ink-muted">
      <span aria-hidden="true" className="mt-1 size-2 shrink-0 rounded-full" style={{ background: done ? "var(--green)" : "#ffb547" }} />
      {done ? "Complète" : `Sans ${missing.join(", ")}`}
    </span>
  );
}
