"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import ProductImage from "@/components/ui/ProductImage";
import { useAdminProductsQuery, type AdminProductRow } from "@/features/admin/api/productsApi";
import BrandImagesSection from "@/features/admin/personalization/BrandImagesSection";

export default function VitrinePage() {
  return (
    <Suspense>
      <Vitrine />
    </Suspense>
  );
}

// L'onglet Vitrine (20/12, demande de Mehdi : séparer la présentation du stock) : ce que le client voit de chaque produit,
// pour l'admin. Deux parties : les fiches (photo, nom, ce qui manque) et les images des rayons (logos, couvertures des
// séries, venues de la Personnalisation). La recherche, la partie et la page vivent dans l'adresse : le retour d'une
// fiche ramène ici.
function Vitrine() {
  const params = useSearchParams();
  const [part, setPart] = useState<"fiches" | "images">(params.get("partie") === "images" ? "images" : "fiches");
  const [q, setQ] = useState(params.get("q") ?? "");
  const [page, setPage] = useState(Number(params.get("page")) || 1);
  const here = `/admin/vitrine?${new URLSearchParams(Object.entries({ partie: part === "images" ? part : "", q, page: page > 1 ? page : "" }).filter(([, value]) => value !== "").map(([key, value]) => [key, String(value)])).toString()}`;
  useEffect(() => {
    window.history.replaceState(null, "", here);
  }, [here]);

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Vitrine</h1>
      <div role="group" aria-label="Partie de la vitrine" className="segmented">
        <button type="button" aria-pressed={part === "fiches"} onClick={() => setPart("fiches")}>
          Fiches produits
        </button>
        <button type="button" aria-pressed={part === "images"} onClick={() => setPart("images")}>
          Logos et séries
        </button>
      </div>
      {part === "images" ? (
        <BrandImagesSection />
      ) : (
        <Sheets
          q={q}
          page={page}
          here={here}
          onSearch={(value) => {
            setQ(value);
            setPage(1);
          }}
          onPage={setPage}
        />
      )}
    </div>
  );
}

function Sheets({ q, page, here, onSearch, onPage }: { q: string; page: number; here: string; onSearch: (q: string) => void; onPage: (page: number) => void }) {
  const { data, isFetching, error, refetch } = useAdminProductsQuery({ q: q || undefined, sort: "name-asc", page });
  return (
    <div className="space-y-3">
      <label className="block">
        <span className="sr-only">Chercher une fiche</span>
        <input className="input" type="search" placeholder="Chercher…" value={q} onChange={(event) => onSearch(event.target.value)} />
      </label>
      {error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm">
          <p>Impossible de charger les fiches. Vérifiez la connexion puis réessayez.</p>
          <button type="button" className="btn btn-secondary btn-small" onClick={() => refetch()}>
            Réessayer
          </button>
        </div>
      ) : null}
      {/* Une grille de fiches : la photo en grand (c'est ce que le client voit), le nom, et ce qui manque. */}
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
              <span className="line-clamp-2 px-1 text-sm leading-snug font-semibold">{product.name}</span>
              <Missing product={product} />
            </Link>
          </li>
        ))}
        {data?.data.length === 0 ? <li className="col-span-full p-6 text-sm text-ink-muted">Aucune fiche.</li> : null}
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
