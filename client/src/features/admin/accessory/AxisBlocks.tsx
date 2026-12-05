"use client";

import Link from "next/link";
import { useState } from "react";
import { useModelsQuery, type DeviceModel } from "@/features/admin/api/catalogApi";
import { useChoicesQuery } from "@/features/admin/api/choicesApi";
import ChoicePicker from "../products/ChoicePicker";
import { modelGroups } from "./modelGroups";

// Le bloc d'un choix (Couleur, Puissance, Modèle…) : ses valeurs cochées. `onChange` dit les valeurs ajoutées et
// retirées ; la page en fait des versions.
export type AxisChange = (added: string[], removed: string[]) => void;

export const MODEL_AXIS = "Modèle";

// Un choix tiré d'une liste du formulaire (ou des couleurs).
export function ListAxis({ axis, values, onChange }: { axis: string; values: string[]; onChange: AxisChange }) {
  const { data: choices } = useChoicesQuery();
  const list = choices?.lists.find((one) => one.group === null && one.name === axis && one.kinds.includes("accessory"));
  const selector = axis === "Couleur" ? { group: "color" as const } : list ? { listId: list.id } : null;
  if (!selector) {
    return choices ? (
      <p className="text-sm">
        La liste « {axis} » n&apos;existe pas encore.{" "}
        <Link href="/admin/listes" className="font-semibold text-blue-ink underline">
          Crée la liste dans Listes
        </Link>
      </p>
    ) : (
      <p className="text-sm text-ink-muted">Chargement…</p>
    );
  }
  return (
    <ChoicePicker
      {...selector}
      label={axis}
      multiple
      value={values}
      onChange={(next) =>
        onChange(
          next.filter((value) => !values.includes(value)),
          values.filter((value) => !next.includes(value)),
        )
      }
    />
  );
}

// Les téléphones et tablettes du catalogue, rangés par série.
export function ModelAxis({ values, onChange }: { values: string[]; onChange: AxisChange }) {
  const { data: models = [], isLoading } = useModelsQuery();
  const [search, setSearch] = useState("");
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (model: DeviceModel) => words.every((word) => `${model.brand} ${model.name}`.toLowerCase().includes(word));
  const groups = modelGroups(words.length ? models.filter(matches) : models);
  const toggle = (name: string) => (values.includes(name) ? onChange([], [name]) : onChange([name], []));

  return (
    <fieldset className="space-y-3">
      <legend className="label">Modèle</legend>
      {/* Ce qui est coché, y compris une ancienne valeur qui n'est plus dans le catalogue. */}
      <div className="flex flex-wrap gap-2">
        {values.length === 0 ? <p className="text-sm text-ink-muted">Aucun modèle coché.</p> : null}
        {values.map((name) => (
          <button key={name} type="button" className="chip" aria-pressed aria-label={`Retirer ${name}`} onClick={() => toggle(name)}>
            {name} <span aria-hidden="true">×</span>
          </button>
        ))}
      </div>
      <input
        type="search"
        aria-label="Chercher un téléphone"
        className="input"
        placeholder="Chercher un téléphone : 16 pro, s24…"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {isLoading ? <p className="text-sm text-ink-muted">Chargement…</p> : null}
      {words.length && groups.length === 0 ? <p className="text-sm text-ink-muted">Aucun téléphone trouvé.</p> : null}
      <div className="max-h-96 space-y-2 overflow-y-auto">
        {groups.map((group) => {
          const names = group.models.map((model) => model.name);
          const missing = names.filter((name) => !values.includes(name));
          return (
            // La clé change avec la recherche : les séries trouvées s'ouvrent.
            <details key={`${group.title}:${words.length > 0}`} open={words.length > 0} className="rounded-lg border border-line">
              <summary className="cursor-pointer px-3 py-2 font-semibold">
                {group.title}{" "}
                <span className="font-normal text-ink-muted">
                  ({names.length - missing.length}/{names.length})
                </span>
              </summary>
              <div className="flex flex-wrap gap-2 border-t border-line p-3">
                {missing.length > 1 ? (
                  <button type="button" className="btn btn-secondary btn-small" onClick={() => onChange(missing, [])}>
                    {words.length ? "Cocher les résultats" : "Toute la série"}
                  </button>
                ) : null}
                {names.map((name) => (
                  <button key={name} type="button" className="chip" aria-pressed={values.includes(name)} onClick={() => toggle(name)}>
                    {name}
                  </button>
                ))}
              </div>
            </details>
          );
        })}
      </div>
    </fieldset>
  );
}
