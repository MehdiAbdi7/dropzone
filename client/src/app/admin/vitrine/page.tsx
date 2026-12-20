"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ArrowLeftIcon } from "@/components/ui/icons";
import { useCatalogCategoryQuery, useCatalogQuery, useCategoriesQuery } from "@/features/admin/api/catalogApi";
import { useAdminProductsQuery } from "@/features/admin/api/productsApi";
import RayonHeader from "@/features/admin/rayons/RayonHeader";
import { readSelection, type Selection } from "@/features/admin/rayons/selection";
import { Brands, Categories, Makers, Models, Products, SeriesList, Types } from "@/features/admin/vitrine/VitrineSteps";
import { vitrineHref } from "@/features/admin/vitrine/vitrineHref";

export default function VitrinePage() {
  return (
    <Suspense>
      <Vitrine />
    </Suspense>
  );
}

// L'onglet Vitrine (20/12, demande de Mehdi) : la Boutique recréée étape par étape, pour l'admin, avec « Modifier » sur
// chaque chose. L'étape vit dans l'adresse : le retour du navigateur remonte d'un niveau. La recherche et « À compléter »
// court-circuitent les étapes pour aller droit à une fiche.
function Vitrine() {
  const params = useSearchParams();
  const router = useRouter();
  const selection = readSelection(params);
  const [q, setQ] = useState(params.get("q") ?? "");
  const [incomplete, setIncomplete] = useState(params.get("etat") === "incomplete");
  const searching = q.trim() !== "" || incomplete;
  const go = (next: Selection) => router.push(vitrineHref(next));
  const stepHref = vitrineHref(selection);
  // L'adresse où la fiche doit ramener : l'étape, ou la recherche en cours.
  const search = new URLSearchParams();
  if (q) search.set("q", q);
  if (incomplete) search.set("etat", "incomplete");
  const here = searching ? `/admin/vitrine?${search}` : stepHref;

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Vitrine</h1>
      <div className="flex gap-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Chercher une fiche</span>
          <input className="input" type="search" placeholder="Chercher une fiche…" value={q} onChange={(event) => setQ(event.target.value)} />
        </label>
        <button type="button" className={`btn shrink-0 ${incomplete ? "btn-primary" : "btn-secondary"}`} aria-pressed={incomplete} onClick={() => setIncomplete(!incomplete)}>
          À compléter
        </button>
      </div>
      {searching ? <Results q={q.trim()} incomplete={incomplete} here={here} /> : <Steps selection={selection} go={go} here={here} />}
    </div>
  );
}

function Steps({ selection, go, here }: { selection: Selection; go: (next: Selection) => void; here: string }) {
  const { data: counted = [] } = useCatalogQuery();
  const { data: categories = [] } = useCategoriesQuery();
  const current = counted.find((item) => item.slug === selection.category);
  const category = categories.find((item) => item.slug === selection.category);
  const { data: page } = useCatalogCategoryQuery(current?.id ?? 0, { skip: !current });
  const brand = page?.brands.find((item) => item.id === selection.brand);
  const accessory = current?.kind === "accessory";
  // Le niveau au-dessus, pour le bouton « Retour » de l'en-tête.
  const up = selection.series || selection.maker ? { ...selection, series: null, maker: null } : selection.brand ? { ...selection, brand: null } : { ...selection, category: "" };

  return (
    <div className="space-y-3">
      {selection.category ? (
        <button type="button" className="btn btn-secondary btn-small gap-2" onClick={() => go(up)}>
          <ArrowLeftIcon size={16} />
          Retour
          <span className="font-normal text-ink-muted">· {selection.series || selection.maker ? brand?.name : selection.brand ? current?.name : "Catégories"}</span>
        </button>
      ) : null}
      {/* L'en-tête du rayon, le même que dans le Stock : ajouter, renommer, supprimer au niveau ouvert. */}
      <RayonHeader selection={selection} onSelect={go} rootTitle="La Boutique" />
      {!selection.category ? (
        <Categories />
      ) : !current || !category ? null : !selection.brand ? (
        accessory ? <Types categoryId={current.id} category={category} /> : <Brands categoryId={current.id} category={category.slug} />
      ) : accessory ? (
        <Makers category={category.slug} categoryId={current.id} typeId={selection.brand} makerId={selection.maker} here={here} />
      ) : selection.series ? (
        <Models seriesId={selection.series} here={here} />
      ) : (
        <SeriesList category={category.slug} brandId={selection.brand} />
      )}
    </div>
  );
}

function Results({ q, incomplete, here }: { q: string; incomplete: boolean; here: string }) {
  const [page, setPage] = useState(1);
  const { data, error } = useAdminProductsQuery({ q: q || undefined, showcase: incomplete ? "incomplete" : undefined, sort: "name-asc", page });
  if (error) return <p className="field-error">Impossible de charger les fiches. Vérifiez la connexion puis réessayez.</p>;
  if (!data) return <p className="text-sm text-ink-muted">Chargement…</p>;
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-muted">
        {data.pagination.total} fiche{data.pagination.total > 1 ? "s" : ""}
      </p>
      <Products products={data.data} here={here} />
      {data.pagination.pages > 1 ? (
        <div className="flex items-center justify-between gap-3">
          <button type="button" className="btn btn-secondary btn-small" disabled={page === 1} onClick={() => setPage(page - 1)}>
            Précédente
          </button>
          <p className="text-sm text-ink-muted">
            Page {page} sur {data.pagination.pages}
          </p>
          <button type="button" className="btn btn-secondary btn-small" disabled={page >= data.pagination.pages} onClick={() => setPage(page + 1)}>
            Suivante
          </button>
        </div>
      ) : null}
    </div>
  );
}
