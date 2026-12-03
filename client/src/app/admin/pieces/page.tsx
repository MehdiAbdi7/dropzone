"use client";

import { Suspense, useState } from "react";
import { useAdminRole } from "@/features/admin/AdminRoleContext";
import { usePartCategoriesQuery, usePartsQuery } from "@/features/admin/api/partsApi";
import DeviceBrowser from "@/features/admin/parts/DeviceBrowser";
import PartCard from "@/features/admin/parts/PartCard";
import PartsManagerDialog from "@/features/admin/parts/PartsManagerDialog";
import { visibleParts } from "@/features/admin/parts/partsView";
import { repairCapabilities } from "@/features/admin/repairs/repairsView";
import { errorMessage } from "@/lib/errors";

// Les pièces de l'atelier (18/11, étape 1) : le stock de batteries, d'écrans… qui servira aux réparations.
// Depuis le 03/12 on les retrouve par appareil (marque, série, modèle : DeviceBrowser) ; la recherche par nom reste, sur
// toutes les pièces. « Ajout et personnalisation » ouvre une fenêtre (nouvelle pièce, catégories). Une pièce épuisée
// reste affichée, en rouge, pour savoir ce qu'on ne peut pas réparer.
export default function PartsPage() {
  const [text, setText] = useState("");
  // La fenêtre d'ajout ouverte, avec l'appareil déjà choisi le cas échéant.
  const [managing, setManaging] = useState<{ modelId?: number } | null>(null);
  const caps = repairCapabilities(useAdminRole());
  // Toutes les pièces d'un coup (une liste courte) : le parcours et la recherche se font ici, sans nouvel appel.
  const parts = usePartsQuery("");
  const categories = usePartCategoriesQuery();
  const error = parts.error ?? categories.error;
  const searching = text.trim() !== "";
  const found = searching ? visibleParts(parts.data ?? [], null, text) : [];
  const nameOf = (id: number) => categories.data?.find((category) => category.id === id)?.name;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl">Pièces</h1>
          <p className="text-ink-muted">Choisis un téléphone pour voir les pièces qui vont dessus.</p>
        </div>
        {caps.createsPart ? (
          <button type="button" className="btn btn-primary" onClick={() => setManaging({})}>
            Ajout et personnalisation
          </button>
        ) : null}
      </div>

      <label className="block max-w-md">
        <span className="sr-only">Chercher une pièce</span>
        <input
          className="input"
          type="search"
          autoComplete="off"
          maxLength={60}
          placeholder="Chercher une pièce par son nom"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </label>

      {error ? (
        <p role="alert" className="field-error">
          {errorMessage(error)}
        </p>
      ) : parts.isLoading || categories.isLoading ? (
        <p className="text-ink-muted">Chargement…</p>
      ) : categories.data?.length === 0 ? (
        <p className="text-ink-muted">
          Aucune catégorie pour l&apos;instant.{" "}
          {caps.managesStock ? "Ouvre « Ajout et personnalisation » pour créer la première (Batterie, Afficheur…)." : "Demande à l'administrateur d'en créer."}
        </p>
      ) : !searching ? (
        // useSearchParams (l'étape du parcours) exige un Suspense.
        <Suspense>
          <DeviceBrowser
            parts={parts.data ?? []}
            categories={categories.data ?? []}
            onNewPart={caps.createsPart ? (modelId) => setManaging({ modelId }) : undefined}
          />
        </Suspense>
      ) : found.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {found.map((part) => (
            <PartCard key={part.id} part={part} categoryName={nameOf(part.categoryId)} />
          ))}
        </ul>
      ) : (
        <p className="text-ink-muted">Aucune pièce ne correspond à cette recherche.</p>
      )}

      <PartsManagerDialog open={!!managing} onClose={() => setManaging(null)} modelId={managing?.modelId} canEditCategories={caps.managesStock} />
    </div>
  );
}
