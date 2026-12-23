"use client";

import { Suspense, useMemo, useState } from "react";
import { SearchIcon } from "@/components/ui/icons";
import { useAdminRole } from "@/features/admin/AdminRoleContext";
import { usePartCategoriesQuery, usePartDevicesQuery, usePartsQuery } from "@/features/admin/api/partsApi";
import DeviceBrowser from "@/features/admin/parts/DeviceBrowser";
import PartCard from "@/features/admin/parts/PartCard";
import PartsManagerDialog from "@/features/admin/parts/PartsManagerDialog";
import { PART_DEVICES, byCategory, categoriesOf, listParts, modelOptions, modelsLine, type PartDevice, type StockFilter } from "@/features/admin/parts/partsView";
import { repairCapabilities } from "@/features/admin/repairs/repairsView";
import { errorMessage } from "@/lib/errors";

// Les pièces de l'atelier (18/11, étape 1) : le stock de batteries, d'écrans… qui servira aux réparations.
// Depuis le 13/12 (demande de Mehdi : la page était trop longue pour trouver une pièce), deux vues. « Liste » (par défaut) :
// une ligne par pièce, seulement celles en stock, triées par catégorie ; on affine par catégorie ou en tapant le nom OU
// l'appareil (« iphone 13 batterie »). « Par appareil » : le parcours marque, série, modèle du 03/12 (DeviceBrowser).
// Une pièce épuisée reste trouvable (« Épuisées ») pour savoir ce qu'il faut racheter.
const STOCKS: { value: StockFilter; label: string }[] = [
  { value: "in", label: "En stock" },
  { value: "out", label: "Épuisées" },
  { value: "all", label: "Toutes" },
];

// Depuis le 16/12, on choisit d'abord « Smartphones » ou « Ordinateurs portables » : chacun a ses catégories et ses pièces.
export default function PartsPage() {
  const [device, setDevice] = useState<PartDevice>("phone");
  const [view, setView] = useState<"list" | "device">("list");
  const [text, setText] = useState("");
  const [stock, setStock] = useState<StockFilter>("in");
  const [categoryId, setCategoryId] = useState<number | null>(null);
  // La fenêtre d'ajout ouverte, avec l'appareil déjà choisi le cas échéant.
  const [managing, setManaging] = useState<{ modelId?: number } | null>(null);
  const caps = repairCapabilities(useAdminRole());
  // Toutes les pièces d'un coup (une liste courte) : le tri et la recherche se font ici, sans nouvel appel.
  const parts = usePartsQuery("");
  const categories = usePartCategoriesQuery();
  const devices = usePartDevicesQuery();
  const error = parts.error ?? categories.error;
  const modelLabels = useMemo(() => new Map(modelOptions(devices.data ?? []).map((option) => [option.id, option.label])), [devices.data]);

  const ofDevice = categoriesOf(categories.data ?? [], device);
  const known = new Set(ofDevice.map((category) => category.id));
  const all = (parts.data ?? []).filter((part) => known.has(part.categoryId));
  const shown = listParts(all, { categoryId, stock, search: text, modelLabels });
  // Le nombre de chaque catégorie pour le filtre et la recherche en cours : le choix d'une catégorie ne tombe jamais sur du vide.
  const inScope = listParts(all, { categoryId: null, stock, search: text, modelLabels });
  const countOf = (id: number) => inScope.filter((part) => part.categoryId === id).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-end gap-3">
        <h1 className="tabbed-title mr-auto text-2xl sm:text-3xl">Pièces</h1>
        {caps.createsPart ? (
          <button type="button" className="btn btn-primary" onClick={() => setManaging({})}>
            Ajout et personnalisation
          </button>
        ) : null}
      </div>

      <div role="group" aria-label="Type d'appareil" className="segmented">
        {PART_DEVICES.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={device === item.value}
            onClick={() => {
              setDevice(item.value);
              setCategoryId(null);
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="card flex flex-col gap-3 p-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div role="group" aria-label="Façon de chercher" className="segmented">
          <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}>
            Liste
          </button>
          <button type="button" aria-pressed={view === "device"} onClick={() => setView("device")}>
            Par appareil
          </button>
        </div>
        {view === "list" ? (
          <>
            <div role="group" aria-label="Disponibilité" className="segmented">
              {STOCKS.map((item) => (
                <button key={item.value} type="button" aria-pressed={stock === item.value} onClick={() => setStock(item.value)}>
                  {item.label}
                </button>
              ))}
            </div>
            <label className="admin-search w-full sm:ml-auto sm:w-auto sm:min-w-48 sm:max-w-xs sm:flex-1">
              <span className="sr-only">Chercher une pièce</span>
              <SearchIcon size={18} />
              <input
                className="input"
                type="search"
                autoComplete="off"
                maxLength={60}
                placeholder="Pièce ou appareil…"
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
            </label>
          </>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="field-error">
          {errorMessage(error)}
        </p>
      ) : parts.isLoading || categories.isLoading ? (
        <p className="text-ink-muted">Chargement…</p>
      ) : ofDevice.length === 0 ? (
        <p className="text-ink-muted">
          Aucune catégorie pour l&apos;instant.{" "}
          {caps.managesStock ? "Ouvre « Ajout et personnalisation » pour créer la première (Batterie, Afficheur…)." : "Demande à l'administrateur d'en créer."}
        </p>
      ) : view === "device" ? (
        // useSearchParams (l'étape du parcours) exige un Suspense.
        <Suspense>
          <DeviceBrowser
            parts={all}
            categories={ofDevice}
            device={device}
            onNewPart={caps.createsPart ? (modelId) => setManaging({ modelId }) : undefined}
          />
        </Suspense>
      ) : (
        <>
          {/* Les catégories en pastilles, avec leur nombre : on passe de Batterie à Afficheur d'un toucher. */}
          <div role="group" aria-label="Catégorie" className="segmented">
            <button type="button" aria-pressed={categoryId === null} onClick={() => setCategoryId(null)}>
              Toutes <span className="text-xs opacity-80">{inScope.length}</span>
            </button>
            {ofDevice.map((category) => (
              <button key={category.id} type="button" aria-pressed={categoryId === category.id} onClick={() => setCategoryId(category.id)}>
                {category.name} <span className="text-xs opacity-80">{countOf(category.id)}</span>
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <p className="text-ink-muted">
              {text.trim() ? "Aucune pièce ne correspond à cette recherche." : stock === "in" ? "Aucune pièce en stock ici." : stock === "out" ? "Aucune pièce épuisée ici." : "Aucune pièce ici."}
            </p>
          ) : (
            byCategory(shown, ofDevice).map((group) => (
              <section key={group.id} className="space-y-1">
                {/* Le titre de la catégorie seulement quand plusieurs sont mélangées. */}
                {categoryId === null ? <h2 className="px-1 text-sm font-bold uppercase tracking-wide text-blue-ink">{group.name}</h2> : null}
                <ul className="card divide-y divide-line">
                  {group.parts.map((part) => (
                    <PartCard key={part.id} part={part} line models={modelsLine(part.modelIds, modelLabels)} />
                  ))}
                </ul>
              </section>
            ))
          )}
        </>
      )}

      <PartsManagerDialog device={device} open={!!managing} onClose={() => setManaging(null)} modelId={managing?.modelId} canEditCategories={caps.managesStock} />
    </div>
  );
}
