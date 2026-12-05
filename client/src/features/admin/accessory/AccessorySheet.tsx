"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { OPTION_ORDER_BY_KIND } from "@/config/catalog";
import { useModelsQuery, useScreenSizesQuery } from "@/features/admin/api/catalogApi";
import { useChoicesQuery } from "@/features/admin/api/choicesApi";
import { useCanEdit } from "@/features/admin/ReadOnly";
import CompatibleModelsPicker from "../products/CompatibleModelsPicker";
import type { ProductDraft } from "../products/productDraft";
import { InfoFields, SpecsFields } from "../products/ProductFormDialogs";
import { TEMPLATES, templateFor, type TemplateId } from "./accessoryRules";
import { addValue, applyAll, axesOf, fillEmpty, removeValue, SCREEN_AXIS, valuesOf, withPhones, type Bulk } from "./accessoryVersions";
import { ListAxis, ModelAxis } from "./AxisBlocks";
import { compatibleAfter, MODEL_AXIS, withoutLostModels } from "./modelGroups";
import VersionList from "./VersionList";

const unique = (list: string[]) => [...new Set(list)];
const rank = (axis: string) => {
  const at = OPTION_ORDER_BY_KIND.accessory.indexOf(axis);
  return at === -1 ? OPTION_ORDER_BY_KIND.accessory.length : at;
};
const CARD = "space-y-3 rounded-xl border border-line bg-surface p-4 sm:p-5";

// Le formulaire d'un accessoire sur une seule page (05/12) : sa présentation, ce qui distingue ses versions, puis les
// versions elles-mêmes. Le brouillon et l'envoi restent dans ProductForm.
export default function AccessorySheet({
  draft,
  set,
  typeName,
  makerName,
  photo,
  onChangeType,
  onOpenVariant,
}: {
  draft: ProductDraft;
  set: (patch: Partial<ProductDraft>) => void;
  typeName: string | null;
  makerName: string | null;
  photo: ReactNode;
  onChangeType: () => void;
  onOpenVariant: (key: string) => void;
}) {
  const canEdit = useCanEdit();
  const { data: models = [] } = useModelsQuery();
  const { data: sizes = [] } = useScreenSizesQuery();
  const { data: choices } = useChoicesQuery();
  // Un produit neuf : le modèle de formulaire propose les choix. Un produit enregistré montre ceux de ses versions.
  const isNew = !draft.variants.some((variant) => variant.id !== undefined);
  const [chosen, setChosen] = useState<TemplateId | null>(null);
  const template = chosen ?? templateFor(typeName ?? "", draft.name);
  const [extra, setExtra] = useState<string[]>([]);
  const [bulk, setBulk] = useState<Bulk>({});
  const [warranty, setWarranty] = useState("");
  // Le retrait de versions enregistrées, en attente du « Oui ».
  const [pending, setPending] = useState<{ axis: string; added: string[]; removed: string[]; count: number } | null>(null);

  const axes = unique([...(isNew ? TEMPLATES[template].axes : []), ...axesOf(draft.variants), ...extra]).sort(
    (a, b) => rank(a) - rank(b),
  );
  const listNames = choices?.lists.filter((l) => l.group === null && l.kinds.includes("accessory")).map((l) => l.name) ?? [];
  const otherAxes = unique([MODEL_AXIS, ...listNames, "Couleur"]).filter((axis) => !axes.includes(axis));

  // Les versions après des valeurs ajoutées et retirées, et le nombre de versions enregistrées que cela retire.
  function nextVersions(axis: string, added: string[], removed: string[]) {
    let variants = draft.variants;
    let savedRemoved = 0;
    for (const value of added) {
      variants = fillEmpty(addValue(variants, axis, value), bulk);
      if (axis === SCREEN_AXIS) {
        variants = withPhones(variants, value, sizes.find((one) => one.size === value)?.models.map((m) => m.id) ?? []);
      }
    }
    for (const value of removed) {
      const result = removeValue(variants, axis, value);
      variants = fillEmpty(result.variants, bulk);
      savedRemoved += result.savedRemoved;
    }
    return { variants, savedRemoved };
  }

  // Un accessoire « pour des modèles » : cocher ou décocher un modèle suit dans la compatibilité de la fiche.
  function commit(axis: string, added: string[], removed: string[]) {
    let compatibleModelIds = draft.compatibleModelIds;
    if (axis === MODEL_AXIS) {
      for (const name of added) compatibleModelIds = compatibleAfter(compatibleModelIds, models, name, true);
      for (const name of removed) compatibleModelIds = compatibleAfter(compatibleModelIds, models, name, false);
    }
    setPending(null);
    set({ variants: nextVersions(axis, added, removed).variants, compatibleModelIds });
  }

  function change(axis: string, added: string[], removed: string[]) {
    const { savedRemoved } = nextVersions(axis, added, removed);
    if (savedRemoved > 0) setPending({ axis, added, removed, count: savedRemoved });
    else commit(axis, added, removed);
  }

  // Entrée dans un champ enverrait tout le formulaire.
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault();
  }

  return (
    <div className="space-y-5" onKeyDown={onKeyDown}>
      <fieldset disabled={!canEdit} className="min-w-0 space-y-5">
        <InfoFields draft={draft} set={set} />
        <section className={CARD}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm">
              <span className="text-ink-muted">Type et marque : </span>
              <span className="font-semibold">{[typeName ?? "Sans type", makerName].filter(Boolean).join(" · ")}</span>
            </p>
            {canEdit ? (
              <button type="button" className="btn btn-secondary btn-small" onClick={onChangeType}>
                Changer
              </button>
            ) : null}
          </div>
          {photo}
        </section>

        {isNew ? (
          <section className={CARD}>
            <h2 className="font-display text-base font-bold">Quel modèle de formulaire ?</h2>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(TEMPLATES) as TemplateId[]).map((id) => (
                <button key={id} type="button" className="chip" aria-pressed={id === template} onClick={() => setChosen(id)}>
                  {TEMPLATES[id].label}
                </button>
              ))}
            </div>
          </section>
        ) : null}

        <section className={CARD}>
          <h2 className="font-display text-base font-bold">Ce qui distingue les versions</h2>
          <p className="text-sm text-ink-muted">
            {axes.length > 0
              ? "Coche les valeurs : une version est créée pour chaque combinaison."
              : "Rien : le produit n'a qu'une version. Ajoute un choix s'il en existe plusieurs."}
          </p>
          {axes.map((axis) => (
            <div key={axis} className="border-t border-line pt-3">
              {axis === MODEL_AXIS ? (
                <ModelAxis values={valuesOf(draft.variants, axis)} onChange={(added, removed) => change(axis, added, removed)} />
              ) : (
                <ListAxis axis={axis} values={valuesOf(draft.variants, axis)} onChange={(added, removed) => change(axis, added, removed)} />
              )}
              {pending?.axis === axis ? (
                <div role="alert" className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-red bg-red-soft p-3 text-sm">
                  <span className="font-semibold text-red">
                    {pending.count > 1 ? `${pending.count} versions enregistrées seront retirées.` : "1 version enregistrée sera retirée."}
                  </span>
                  <button type="button" className="btn btn-danger btn-small" onClick={() => commit(pending.axis, pending.added, pending.removed)}>
                    Oui, retirer
                  </button>
                  <button type="button" className="btn btn-small" onClick={() => setPending(null)}>
                    Non
                  </button>
                </div>
              ) : null}
            </div>
          ))}
          {canEdit && otherAxes.length > 0 ? (
            <details className="border-t border-line pt-3">
              <summary className="cursor-pointer text-sm font-semibold text-blue-ink">+ Ajouter un choix</summary>
              <div className="mt-2 flex flex-wrap gap-2">
                {otherAxes.map((axis) => (
                  <button key={axis} type="button" className="chip" onClick={() => setExtra([...extra, axis])}>
                    {axis}
                  </button>
                ))}
              </div>
            </details>
          ) : null}
        </section>
      </fieldset>

      <VersionList
        variants={draft.variants}
        bulk={bulk}
        onBulk={setBulk}
        onChange={(variants) =>
          set({ variants, compatibleModelIds: withoutLostModels(draft.compatibleModelIds, models, draft.variants, variants) })
        }
        onOpen={onOpenVariant}
      />

      <details className={CARD}>
        <summary className="cursor-pointer font-display text-base font-bold">Options avancées</summary>
        <fieldset disabled={!canEdit} className="min-w-0 space-y-4 pt-3">
          <div className="flex flex-wrap items-end gap-2">
            <label className="block">
              <span className="label">Garantie pour toutes (mois)</span>
              <input
                className="input w-40"
                inputMode="numeric"
                value={warranty}
                onChange={(event) => setWarranty(event.target.value.replace(/\D/g, "").slice(0, 2))}
              />
            </label>
            <button
              type="button"
              className="btn btn-secondary btn-small"
              disabled={!warranty}
              onClick={() => {
                setBulk({ ...bulk, warrantyMonths: warranty });
                set({ variants: applyAll(draft.variants, { warrantyMonths: warranty }) });
              }}
            >
              Appliquer à toutes
            </button>
          </div>
          <SpecsFields draft={draft} set={set} />
          {axes.includes(MODEL_AXIS) || axes.includes(SCREEN_AXIS) ? null : (
            <div className="space-y-2">
              <p className="label">Téléphones compatibles (vide : universel)</p>
              <CompatibleModelsPicker value={draft.compatibleModelIds} onChange={(compatibleModelIds) => set({ compatibleModelIds })} />
            </div>
          )}
        </fieldset>
      </details>
    </div>
  );
}
