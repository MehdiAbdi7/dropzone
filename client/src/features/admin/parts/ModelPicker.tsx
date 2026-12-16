"use client";

import { useState } from "react";
import { usePartDevicesQuery } from "@/features/admin/api/partsApi";
import { brandsOf, modelOptions, modelSuggestions, type PartDevice } from "./partsView";

// Les appareils sur lesquels va une pièce (03/12) : on tape un modèle, on le touche pour l'ajouter ; un appareil choisi
// se retire en le touchant. Aucun est permis : la pièce se retrouve alors dans « Sans appareil ».
export default function ModelPicker({ device, value, onChange }: { device: PartDevice; value: number[]; onChange: (ids: number[]) => void }) {
  const [search, setSearch] = useState("");
  const { data: brands } = usePartDevicesQuery();
  // Les appareils proposés sont du type de la pièce ; un appareil déjà lié reste montré, quel qu'il soit.
  const options = modelOptions(brandsOf(brands ?? [], device));
  const chosen = modelOptions(brands ?? []).filter((option) => value.includes(option.id));
  const suggestions = modelSuggestions(options, search, value);

  return (
    <fieldset className="space-y-2">
      <legend className="label">Appareils compatibles</legend>
      {chosen.length ? (
        <div className="flex flex-wrap gap-2">
          {chosen.map((option) => (
            <button
              key={option.id}
              type="button"
              className="chip"
              aria-pressed="true"
              aria-label={`Retirer ${option.label}`}
              onClick={() => onChange(value.filter((id) => id !== option.id))}
            >
              {option.label} <span aria-hidden="true">×</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="text-sm text-ink-muted">Aucun appareil pour l&apos;instant.</p>
      )}
      <input
        className="input"
        type="search"
        autoComplete="off"
        maxLength={60}
        aria-label="Chercher un appareil"
        placeholder="Chercher un modèle (iPhone 13…)"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        // Entrée dans la recherche ne doit pas enregistrer la pièce.
        onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
      />
      {suggestions.length ? (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((option) => (
            <button
              key={option.id}
              type="button"
              className="chip"
              aria-pressed="false"
              onClick={() => {
                onChange([...value, option.id]);
                setSearch("");
              }}
            >
              + {option.label}
            </button>
          ))}
        </div>
      ) : search.trim() ? (
        <p className="text-sm text-ink-muted">Aucun autre modèle trouvé. Les modèles se créent dans le Catalogue, rangés dans une série.</p>
      ) : null}
    </fieldset>
  );
}
