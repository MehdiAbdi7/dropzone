"use client";

import { useState } from "react";
import { useSetSeriesModelsMutation, type AdminCatalogBrandPage } from "@/features/admin/api/catalogApi";
import { useCanEdit } from "@/features/admin/ReadOnly";
import { errorMessage } from "@/lib/errors";

// L'alerte jaune : un modèle en vente sans série n'apparaît pas dans la Boutique.
// « Ranger » l'ajoute à la fin de la série choisie.
export default function UnassignedAlert({ data }: { data: AdminCatalogBrandPage }) {
  const { series, unassigned } = data;
  const [setModels, state] = useSetSeriesModelsMutation();
  const canEdit = useCanEdit();
  const [choice, setChoice] = useState<Record<number, number>>({});

  return (
    <section role="alert" className="space-y-3 rounded-xl border border-amber/40 bg-amber-soft p-4 text-ink">
      <p>
        <strong className="text-amber">
          {unassigned.length} modèle{unassigned.length > 1 ? "s" : ""} en vente sans série
        </strong>{" "}
        : {unassigned.length > 1 ? "ils n'apparaissent" : "il n'apparaît"} pas dans la boutique tant qu&apos;
        {unassigned.length > 1 ? "ils ne sont rangés" : "il n'est rangé"} nulle part.
      </p>
      <ul className="space-y-2">
        {unassigned.map((item) => {
          const target = series.find((one) => one.id === (choice[item.deviceModelId] ?? series[0]?.id));
          return (
            <li key={item.deviceModelId} className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{item.name}</span>
              {!canEdit ? null : series.length > 0 ? (
                <>
                  <label className="sr-only" htmlFor={`range-${item.deviceModelId}`}>
                    Série pour {item.name}
                  </label>
                  <select
                    id={`range-${item.deviceModelId}`}
                    className="input min-h-9 w-auto py-1 text-sm"
                    value={target?.id}
                    onChange={(event) => setChoice({ ...choice, [item.deviceModelId]: Number(event.target.value) })}
                  >
                    {series.map((one) => (
                      <option key={one.id} value={one.id}>
                        {one.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    disabled={!target || state.isLoading}
                    onClick={() => target && setModels({ id: target.id, modelIds: [...target.modelIds, item.deviceModelId] })}
                  >
                    Ranger
                  </button>
                </>
              ) : (
                <span className="text-sm text-ink-muted">Crée d&apos;abord une série.</span>
              )}
            </li>
          );
        })}
      </ul>
      {state.error ? <p className="field-error">{errorMessage(state.error)}</p> : null}
    </section>
  );
}
