"use client";

import Link from "next/link";
import { useState } from "react";
import { useModelsQuery, type DeviceModel } from "@/features/admin/api/catalogApi";
import { useChoicesQuery } from "@/features/admin/api/choicesApi";
import { useCanEdit } from "@/features/admin/ReadOnly";
import ChoicePicker from "../products/ChoicePicker";
import { modelGroups } from "./modelGroups";
import { modelSections } from "./versionGroups";

// La fenêtre d'un choix (Couleur, Puissance, Modèle…) : ses valeurs cochées. `onChange` dit les valeurs ajoutées et
// retirées ; la page en fait des versions.
export type AxisChange = (added: string[], removed: string[]) => void;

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

// Les téléphones et tablettes du catalogue : on cherche, ou on ouvre une série pour voir ses cases. Rien d'autre n'est
// étalé d'avance.
export function ModelAxis({ values, onChange }: { values: string[]; onChange: AxisChange }) {
  const canEdit = useCanEdit();
  const { data: models = [], isLoading } = useModelsQuery();
  const [search, setSearch] = useState("");
  const [serie, setSerie] = useState<string | null>(null);
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (model: DeviceModel) => words.every((word) => `${model.brand} ${model.name}`.toLowerCase().includes(word));
  const sections = modelSections(models, values);
  const opened = sections.find((section) => section.title === serie);
  const found = words.length ? modelGroups(models.filter(matches)).flatMap((group) => group.models.map((model) => model.name)) : null;
  const names = found ?? opened?.names ?? null;
  const missing = names?.filter((name) => !values.includes(name)) ?? [];
  const toggle = (name: string) => (values.includes(name) ? onChange([], [name]) : onChange([name], []));

  return (
    <div className="space-y-3">
      <input
        type="search"
        aria-label="Chercher un téléphone"
        className="input"
        placeholder="Chercher un téléphone : 16 pro, s24…"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {isLoading ? <p className="text-sm text-ink-muted">Chargement…</p> : null}
      {names ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {found ? null : (
              <>
                <button type="button" className="btn btn-secondary btn-small" onClick={() => setSerie(null)}>
                  ‹ Séries
                </button>
                <h3 className="font-semibold">{serie}</h3>
              </>
            )}
            {canEdit && missing.length > 1 ? (
              <button type="button" className="btn btn-secondary btn-small ml-auto" onClick={() => onChange(missing, [])}>
                {found ? "Cocher les résultats" : "Toute la série"}
              </button>
            ) : null}
          </div>
          {names.length === 0 ? <p className="text-sm text-ink-muted">Aucun téléphone trouvé.</p> : null}
          <fieldset disabled={!canEdit} className="grid min-w-0 gap-x-4 sm:grid-cols-2">
            {names.map((name) => (
              <label key={name} className="flex min-h-11 items-center gap-3 border-b border-line">
                <input type="checkbox" className="size-5" checked={values.includes(name)} onChange={() => toggle(name)} />
                {name}
              </label>
            ))}
          </fieldset>
        </>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {sections.map((section) => (
            <li key={section.title}>
              <button type="button" className="flex min-h-11 w-full items-center gap-3 px-3 text-left" onClick={() => setSerie(section.title)}>
                <span className="flex-1 font-semibold">{section.title}</span>
                <span className={`text-sm ${section.checked ? "font-semibold text-blue-ink" : "text-ink-muted"}`}>
                  {section.checked ? `${section.checked} coché${section.checked > 1 ? "s" : ""}` : "aucun"}
                </span>
                <span aria-hidden="true" className="text-ink-muted">
                  ›
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
