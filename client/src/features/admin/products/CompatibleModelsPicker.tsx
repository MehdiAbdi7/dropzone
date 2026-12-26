"use client";

import { useState } from "react";
import BrandName from "@/components/ui/BrandName";
import Field from "@/components/ui/Field";
import { KIND_LABELS } from "@/config/catalog";
import { useModelsQuery } from "@/features/admin/api/catalogApi";

// Pour un accessoire (coque, verre trempé) : les modèles avec lesquels il est
// compatible, à cocher. Une coque peut aller sur plusieurs modèles de même taille.
// Sert aussi pour chaque variante d'un verre (12/11) : `id` distingue les champs de recherche.
export default function CompatibleModelsPicker({
  value,
  onChange,
  id = "compatible-search",
}: {
  value: number[];
  onChange: (ids: number[]) => void;
  id?: string;
}) {
  const { data: models = [] } = useModelsQuery();
  const [search, setSearch] = useState("");
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = words.length
    ? models.filter((model) => words.every((word) => `${model.brand} ${model.name}`.toLowerCase().includes(word)))
    : [];
  const selected = models.filter((model) => value.includes(model.id));

  const toggle = (id: number) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" aria-label="Modèles compatibles cochés">
        {selected.length === 0 ? <p className="text-sm text-ink-muted">Aucun modèle coché.</p> : null}
        {selected.map((model) => (
          <button key={model.id} type="button" className="chip" aria-pressed onClick={() => toggle(model.id)}>
            <BrandName name={model.brand} /> {model.name} <span aria-hidden="true">×</span>
            <span className="sr-only">(retirer)</span>
          </button>
        ))}
      </div>
      <Field id={id} label="Ajouter un modèle compatible" hint="Tapez quelques lettres : 15 pro, s24…">
        <input
          id={id}
          className="input"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </Field>
      {matches.length > 0 ? (
        // 20 rem et non 12 : la liste de recherche montrait 5 modèles puis défilait dans un petit cadre.
        <ul className="max-h-80 space-y-1 overflow-y-auto rounded-lg border border-line p-2 text-sm">
          {matches.slice(0, 30).map((model) => (
            <li key={model.id}>
              <label className="flex items-center gap-2 py-1">
                <input type="checkbox" checked={value.includes(model.id)} onChange={() => toggle(model.id)} className="size-4" />
                <BrandName name={model.brand} /> {model.name} <span className="text-ink-muted">({KIND_LABELS[model.kind]})</span>
              </label>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
