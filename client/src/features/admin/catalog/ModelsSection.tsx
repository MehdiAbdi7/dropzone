"use client";

import { useState, type FormEvent } from "react";
import BrandName from "@/components/ui/BrandName";
import Field from "@/components/ui/Field";
import { TrashIcon } from "@/components/ui/icons";
import { DEVICE_KINDS, KIND_LABELS } from "@/config/catalog";
import { useCreateModelMutation, useDeleteModelMutation, useModelsQuery, useUpdateModelMutation, type DeviceModel } from "@/features/admin/api/catalogApi";
import SearchField from "@/features/admin/ui/SearchField";
import { errorMessage } from "@/lib/errors";
import type { ProductKind } from "@/types/api";
import { CanEdit, OwnerOnly, useCanEdit } from "@/features/admin/ReadOnly";
import BrandField from "../products/BrandField";

// ---------- Les modèles d'appareils ----------

// L'année d'un modèle, corrigée sur place : enregistrée quand on quitte le champ.
// Une année fausse rangerait mal le modèle dans la Boutique (du plus récent au plus ancien).
function YearField({ model }: { model: DeviceModel }) {
  const [updateModel, { isLoading, error }] = useUpdateModelMutation();
  const [year, setYear] = useState(model.releaseYear ? String(model.releaseYear) : "");
  const canEdit = useCanEdit();

  function save() {
    if (/^\d{4}$/.test(year) && Number(year) !== model.releaseYear) {
      updateModel({ id: model.id, releaseYear: Number(year) });
    }
  }

  return (
    <label className="flex items-center gap-2 text-xs text-ink-muted">
      Année
      <input
        className="input min-h-8 w-20 py-0.5 text-sm"
        inputMode="numeric"
        aria-label={`Année de sortie de ${model.brand} ${model.name}`}
        value={year}
        disabled={isLoading || !canEdit}
        aria-invalid={error ? true : undefined}
        onChange={(event) => setYear(event.target.value.trim())}
        onBlur={save}
      />
      {error ? <span className="text-red">{errorMessage(error)}</span> : null}
    </label>
  );
}

export default function ModelsSection() {
  const { data: models = [] } = useModelsQuery();
  const [createModel, createState] = useCreateModelMutation();
  const [deleteModel, deleteState] = useDeleteModelMutation();
  const [kind, setKind] = useState<ProductKind>("phone");
  const [search, setSearch] = useState("");
  const [brand, setBrand] = useState("");
  const [newBrand, setNewBrand] = useState(false);
  const [name, setName] = useState("");
  const [year, setYear] = useState("");

  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = models.filter(
    (model) => model.kind === kind && words.every((word) => `${model.brand} ${model.name}`.toLowerCase().includes(word)),
  );

  const brands = [...new Set(models.filter((model) => model.kind === kind).map((model) => model.brand))];

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    try {
      await createModel({ brand, name, kind, releaseYear: Number(year) }).unwrap();
      setName("");
      setYear("");
    } catch {
      // Affiché sous le formulaire.
    }
  }

  return (
    <section aria-label="Modèles d'appareils" className="space-y-4">
      <div className="tools">
        <div role="group" aria-label="Sorte d'appareil" className="segmented">
          {DEVICE_KINDS.map((value) => (
            <button key={value} type="button" aria-pressed={kind === value} onClick={() => setKind(value)}>
              {KIND_LABELS[value]}
            </button>
          ))}
        </div>
        <SearchField label="Chercher un modèle" placeholder="Marque ou modèle…" value={search} onChange={setSearch} />
      </div>
      <p className="text-sm text-ink-muted">
        {shown.length} modèle{shown.length > 1 ? "s" : ""}. L&apos;année range la Boutique, du plus récent au plus ancien.
      </p>
      <ul className="card max-h-96 divide-y divide-line overflow-y-auto">
        {shown.map((model) => (
          <li key={model.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 text-sm">
            <span>
              <BrandName name={model.brand} /> <strong>{model.name}</strong>
            </span>
            <YearField model={model} />
            {model.usage > 0 ? (
              <span className="text-xs text-ink-muted">
                utilisé par {model.usage} produit{model.usage > 1 ? "s" : ""}
              </span>
            ) : (
              <OwnerOnly>
                <button type="button" className="row-icon row-icon-danger" aria-label={`Supprimer ${model.brand} ${model.name}`} title="Supprimer" onClick={() => deleteModel(model.id)}>
                  <TrashIcon size={18} />
                </button>
              </OwnerOnly>
            )}
          </li>
        ))}
      </ul>
      {deleteState.error ? <p className="field-error">{errorMessage(deleteState.error)}</p> : null}

      <CanEdit>
        <form onSubmit={onCreate} className="card grid gap-4 p-5 sm:grid-cols-[1fr_7rem_auto] sm:items-end">
          <div className="sm:col-span-3">
            <BrandField
              brands={brands}
              value={brand}
              typing={newBrand}
              onChange={(name, typing) => {
                setBrand(name);
                setNewBrand(typing);
              }}
            />
          </div>
          <Field id="model-name" label={`Nouveau modèle (${KIND_LABELS[kind].toLowerCase()})`}>
            <input id="model-name" className="input" value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field id="model-year" label="Année de sortie">
            <input
              id="model-year"
              className="input"
              inputMode="numeric"
              placeholder="2026"
              value={year}
              onChange={(event) => setYear(event.target.value.trim())}
            />
          </Field>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={createState.isLoading || !brand.trim() || !name.trim() || !/^\d{4}$/.test(year)}
          >
            Ajouter
          </button>
          {createState.error ? <p className="field-error sm:col-span-3">{errorMessage(createState.error)}</p> : null}
        </form>
      </CanEdit>
    </section>
  );
}
