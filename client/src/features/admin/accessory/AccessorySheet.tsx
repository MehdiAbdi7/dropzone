"use client";

import { useState, type ReactNode } from "react";
import { ClipboardCheckIcon, GridIcon } from "@/components/ui/icons";
import { useModelsQuery, useScreenSizesQuery } from "@/features/admin/api/catalogApi";
import { useChoicesQuery } from "@/features/admin/api/choicesApi";
import { useCanEdit } from "@/features/admin/ReadOnly";
import CompatibleModelsPicker from "../products/CompatibleModelsPicker";
import EditDialog from "../products/EditDialog";
import { SheetList, SheetTile } from "../products/FormParts";
import type { ProductDraft, VariantDraft } from "../products/productDraft";
import { SpecsFields } from "../products/ProductFormDialogs";
import { TEMPLATES, templateFor, type TemplateId } from "./accessoryRules";
import { addValue, applyAll, axesOf, fillEmpty, removeValue, SCREEN_AXIS, valuesOf, withPhones, type Bulk } from "./accessoryVersions";
import { ListAxis, ModelAxis } from "./AxisBlocks";
import { compatibleAfter, MODEL_AXIS, withoutLostModels } from "./modelGroups";
import { axisRank, axisSummary, groupAxis, groupSummary, mergeSubset, versionGroups } from "./versionGroups";
import { BulkFields, VersionRows } from "./VersionList";

const unique = (list: string[]) => [...new Set(list)];

function Count({ value }: { value: number }) {
  return <span className="font-display text-base font-bold text-blue-ink">{value}</span>;
}

// La fiche d'un accessoire (05/12) : des lignes toutes visibles à l'arrivée, et une fenêtre par sujet. Les trois
// premières (photos, nom, type) viennent de ProductForm, comme le brouillon et l'envoi.
export default function AccessorySheet({
  draft,
  set,
  typeName,
  tiles,
  onOpenVariant,
}: {
  draft: ProductDraft;
  set: (patch: Partial<ProductDraft>) => void;
  typeName: string | null;
  tiles: ReactNode;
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
  const [section, setSection] = useState<"choices" | "prices" | "more" | null>(null);
  // La fenêtre d'un choix et celle d'un groupe de versions s'ouvrent par-dessus.
  const [openAxis, setOpenAxis] = useState<string | null>(null);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [bulk, setBulk] = useState<Bulk>({});
  const [groupBulk, setGroupBulk] = useState<Bulk>({});
  const [warranty, setWarranty] = useState("");
  // Le retrait de versions enregistrées, en attente du « Oui ».
  const [pending, setPending] = useState<{ added: string[]; removed: string[]; count: number } | null>(null);

  const axes = unique([...(isNew ? TEMPLATES[template].axes : []), ...axesOf(draft.variants), ...extra]).sort(
    (a, b) => axisRank(a) - axisRank(b),
  );
  const listNames = choices?.lists.filter((l) => l.group === null && l.kinds.includes("accessory")).map((l) => l.name) ?? [];
  const otherAxes = unique([MODEL_AXIS, ...listNames, "Couleur"]).filter((axis) => !axes.includes(axis));
  const filled = axes.filter((axis) => valuesOf(draft.variants, axis).length > 0);

  const grouping = groupAxis(draft.variants);
  const groups = grouping ? versionGroups(draft.variants, grouping) : [];
  const group = groups.find((one) => one.value === openGroup);
  const prices = groupSummary(draft.variants);
  const compatible = draft.compatibleModelIds.length;
  const plural = compatible > 1 ? "s" : "";

  const setVariants = (variants: VariantDraft[]) =>
    set({ variants, compatibleModelIds: withoutLostModels(draft.compatibleModelIds, models, draft.variants, variants) });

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
    if (savedRemoved > 0) setPending({ added, removed, count: savedRemoved });
    else commit(axis, added, removed);
  }

  function closeAxis() {
    setPending(null);
    setOpenAxis(null);
  }

  // Fermer par Échap ne quitte pas toujours le champ : ce qui est tapé « pour toutes » remplit aussi à la fermeture.
  function closePrices() {
    if (canEdit) setVariants(fillEmpty(draft.variants, bulk));
    setSection(null);
  }

  function closeGroup() {
    if (canEdit && group) setVariants(mergeSubset(draft.variants, group.variants, fillEmpty(group.variants, groupBulk)));
    setGroupBulk({});
    setOpenGroup(null);
  }

  const rows = (variants: VariantDraft[], onChange: (next: VariantDraft[]) => void) => (
    <VersionRows variants={variants} canRemove={draft.variants.length > 1} onChange={onChange} onOpen={onOpenVariant} />
  );

  return (
    <>
      <SheetList>
        {tiles}
        <SheetTile
          title="Choix"
          status={filled.length ? filled.map((axis) => `${axis} : ${valuesOf(draft.variants, axis).length}`).join(" · ") : "Une seule version"}
          state={filled.length ? "done" : "optional"}
          preview={<ClipboardCheckIcon size={20} />}
          onClick={() => setSection("choices")}
        />
        <SheetTile
          title="Prix et stock"
          status={prices.text}
          state={prices.todo ? "todo" : "done"}
          preview={<Count value={draft.variants.length} />}
          onClick={() => setSection("prices")}
        />
        <SheetTile
          title="Plus"
          status={`${compatible ? `${compatible} téléphone${plural} compatible${plural}` : "Universel"} · garantie`}
          state="optional"
          preview={<GridIcon size={20} />}
          onClick={() => setSection("more")}
        />
      </SheetList>

      <EditDialog done="Terminé" open={section === "choices"} size="md" title="Ce qui distingue les versions" onClose={() => setSection(null)}>
        {isNew ? (
          <label className="block">
            <span className="label">Modèle de formulaire</span>
            <select className="input" disabled={!canEdit} value={template} onChange={(event) => setChosen(event.target.value as TemplateId)}>
              {(Object.keys(TEMPLATES) as TemplateId[]).map((id) => (
                <option key={id} value={id}>
                  {TEMPLATES[id].label}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {axes.length === 0 ? <p className="text-sm text-ink-muted">Aucun choix : le produit n&apos;a qu&apos;une version.</p> : null}
        <div className="space-y-2">
          {axes.map((axis) => {
            const values = valuesOf(draft.variants, axis);
            return (
              <SheetTile
                key={axis}
                title={axis}
                status={axisSummary(values)}
                state={values.length ? "done" : "optional"}
                preview={<Count value={values.length} />}
                onClick={() => setOpenAxis(axis)}
              />
            );
          })}
        </div>
        {canEdit && otherAxes.length > 0 ? (
          <select
            className="input"
            aria-label="Ajouter un choix"
            value=""
            onChange={(event) => {
              setExtra([...extra, event.target.value]);
              setOpenAxis(event.target.value);
            }}
          >
            <option value="" disabled>
              + Ajouter un choix
            </option>
            {otherAxes.map((axis) => (
              <option key={axis}>{axis}</option>
            ))}
          </select>
        ) : null}
      </EditDialog>

      <EditDialog done="Terminé"
        open={openAxis !== null}
        size="md"
        title={openAxis ?? "Choix"}
        // La liste des modèles se parcourt aussi en consultation : elle neutralise elle-même ses cases.
        locked={!canEdit && openAxis !== MODEL_AXIS}
        onClose={closeAxis}
        toolbar={
          pending && openAxis ? (
            <div role="alert" className="flex flex-wrap items-center gap-2 rounded-lg border border-red bg-red-soft p-3 text-sm">
              <span className="font-semibold text-red">
                {pending.count > 1 ? `${pending.count} versions enregistrées seront retirées.` : "1 version enregistrée sera retirée."}
              </span>
              <button type="button" className="btn btn-danger btn-small" onClick={() => commit(openAxis, pending.added, pending.removed)}>
                Oui, retirer
              </button>
              <button type="button" className="btn btn-small" onClick={() => setPending(null)}>
                Non
              </button>
            </div>
          ) : undefined
        }
      >
        {openAxis === MODEL_AXIS ? (
          <ModelAxis values={valuesOf(draft.variants, openAxis)} onChange={(added, removed) => change(openAxis, added, removed)} />
        ) : openAxis ? (
          // La hauteur garde de la place à la liste déroulante de la recherche, qui ne sort pas de la fenêtre.
          <div className="min-h-80">
            <ListAxis axis={openAxis} values={valuesOf(draft.variants, openAxis)} onChange={(added, removed) => change(openAxis, added, removed)} />
          </div>
        ) : null}
      </EditDialog>

      <EditDialog done="Terminé" open={section === "prices"} size="md" title="Prix et stock" onClose={closePrices}>
        {canEdit && draft.variants.length > 1 ? (
          <BulkFields id="all" title="Pour toutes les versions" variants={draft.variants} bulk={bulk} onBulk={setBulk} onChange={setVariants} />
        ) : null}
        {grouping ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {groups.map((one) => {
              const summary = groupSummary(one.variants);
              return (
                <SheetTile
                  key={one.value}
                  title={one.value}
                  status={summary.text}
                  state={summary.todo ? "todo" : "done"}
                  preview={<Count value={one.variants.length} />}
                  onClick={() => setOpenGroup(one.value)}
                />
              );
            })}
          </div>
        ) : (
          rows(draft.variants, setVariants)
        )}
      </EditDialog>

      <EditDialog done="Terminé" open={Boolean(group)} size="md" title={group?.value ?? "Versions"} onClose={closeGroup}>
        {group ? (
          <>
            {canEdit && group.variants.length > 1 ? (
              <BulkFields
                id="group"
                title={`Pour les ${group.variants.length} versions`}
                variants={group.variants}
                bulk={groupBulk}
                onBulk={setGroupBulk}
                onChange={(next) => setVariants(mergeSubset(draft.variants, group.variants, next))}
              />
            ) : null}
            {rows(group.variants, (next) => setVariants(mergeSubset(draft.variants, group.variants, next)))}
          </>
        ) : null}
      </EditDialog>

      <EditDialog done="Terminé" open={section === "more"} size="md" title="Plus" locked={!canEdit} onClose={() => setSection(null)}>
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
        {axes.includes(MODEL_AXIS) || axes.includes(SCREEN_AXIS) ? null : (
          <div className="space-y-2">
            <p className="label">Téléphones compatibles (vide : universel)</p>
            <CompatibleModelsPicker value={draft.compatibleModelIds} onChange={(compatibleModelIds) => set({ compatibleModelIds })} />
          </div>
        )}
        <SpecsFields draft={draft} set={set} />
      </EditDialog>
    </>
  );
}
