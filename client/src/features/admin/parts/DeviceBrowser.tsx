"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { usePartDevicesQuery, type PartCategoryRow, type PartRow } from "@/features/admin/api/partsApi";
import { AdminBreadcrumb } from "@/features/admin/BackStepContext";
import { errorMessage } from "@/lib/errors";
import PartCard from "./PartCard";
import { brandsOf, byCategory, deviceStep, modelOptions, partsOfModel, partsWithoutModel, type PartDevice } from "./partsView";
import Loading from "@/features/admin/ui/Loading";

const PAGE = "/admin/pieces";
const count = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

// Le parcours de la page Pièces (03/12, demande de Mehdi) : la marque, la série, le modèle, puis les seules pièces qui
// vont sur lui, rangées par catégorie. Le choix vit dans l'adresse : le bouton retour remonte d'une étape et un
// rechargement ne le perd pas. Les pièces liées à aucun appareil sont dans « Sans appareil ».
export default function DeviceBrowser({
  parts,
  categories,
  onNewPart,
  device,
}: {
  // Le type choisi en haut de la page : ses marques seulement.
  device: PartDevice;
  parts: PartRow[];
  categories: PartCategoryRow[];
  // Absent pour un rôle qui ne crée pas de pièce.
  onNewPart?: (modelId: number) => void;
}) {
  const params = useSearchParams();
  const devices = usePartDevicesQuery();
  const brands = brandsOf(devices.data ?? [], device);
  const { brand, series, model } = deviceStep(brands, params);
  const orphans = partsWithoutModel(parts, modelOptions(brands).map((option) => option.id));

  if (devices.isLoading) {
    return <Loading />;
  }

  if (params.get("sans")) {
    return (
      <div className="space-y-4">
        <AdminBreadcrumb items={[{ label: "Pièces", href: PAGE }, { label: "Sans appareil" }]} />
        <p className="text-sm text-ink-muted">Ces pièces ne sont liées à aucun appareil : « Modifier » permet de leur en choisir.</p>
        <PartGroups parts={orphans} categories={categories} empty="Toutes les pièces ont leur appareil." />
      </div>
    );
  }

  const brandHref = `${PAGE}?marque=${brand?.id}`;
  const seriesHref = `${brandHref}&serie=${series?.id}`;
  const trail = [
    { label: "Pièces", href: PAGE },
    ...(brand ? [{ label: brand.name, href: brandHref }] : []),
    ...(series ? [{ label: series.name, href: seriesHref }] : []),
    ...(model ? [{ label: model.name }] : []),
  ];

  return (
    <div className="space-y-4">
      {brand ? <AdminBreadcrumb items={trail} /> : null}
      {devices.error ? (
        <p role="alert" className="field-error">
          {errorMessage(devices.error)}
        </p>
      ) : null}

      {model ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl">{model.name}</h2>
            {onNewPart ? (
              <button type="button" className="btn btn-secondary" onClick={() => onNewPart(model.id)}>
                Nouvelle pièce pour ce modèle
              </button>
            ) : null}
          </div>
          <PartGroups parts={partsOfModel(parts, model.id)} categories={categories} empty="Aucune pièce pour ce modèle." />
        </>
      ) : series ? (
        <Tiles title="Choisissez le modèle" tiles={series.models.map((item) => ({ href: `${seriesHref}&modele=${item.id}`, name: item.name, detail: count(partsOfModel(parts, item.id).length, "pièce") }))} />
      ) : brand ? (
        <Tiles title="Choisissez la série" tiles={brand.series.map((item) => ({ href: `${brandHref}&serie=${item.id}`, name: item.name, detail: count(item.models.length, "modèle") }))} />
      ) : (
        <>
          {[...new Set(brands.map((item) => item.category))].map((category) => (
            <Tiles
              key={category}
              title={category}
              tiles={brands
                .filter((item) => item.category === category)
                .map((item) => ({ href: `${PAGE}?marque=${item.id}`, name: item.name, detail: count(item.series.length, "série") }))}
            />
          ))}
          {devices.data && brands.length === 0 ? (
            <p className="text-ink-muted">Aucun modèle rangé dans une série : ils se créent dans le Catalogue.</p>
          ) : null}
          {orphans.length ? <Tiles title="À rattacher" tiles={[{ href: `${PAGE}?sans=1`, name: "Sans appareil", detail: count(orphans.length, "pièce") }]} /> : null}
        </>
      )}
    </div>
  );
}

// Les choix d'une étape, en tuiles.
function Tiles({ title, tiles }: { title: string; tiles: { href: string; name: string; detail: string }[] }) {
  return (
    <section className="space-y-2">
      <h2 className="text-base">{title}</h2>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {tiles.map((tile) => (
          <li key={tile.href}>
            <Link href={tile.href} className="card flex h-full flex-col gap-1 p-4">
              <span className="font-display font-bold leading-snug">{tile.name}</span>
              <span className="text-sm text-ink-muted">{tile.detail}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PartGroups({ parts, categories, empty }: { parts: PartRow[]; categories: PartCategoryRow[]; empty: string }) {
  if (parts.length === 0) {
    return <p className="text-ink-muted">{empty}</p>;
  }
  return byCategory(parts, categories).map((group) => (
    <section key={group.id} className="space-y-2">
      <h3 className="text-base">{group.name}</h3>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {group.parts.map((part) => (
          <PartCard key={part.id} part={part} />
        ))}
      </ul>
    </section>
  ));
}
