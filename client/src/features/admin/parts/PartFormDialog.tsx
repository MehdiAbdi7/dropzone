"use client";

import { useId, type FormEvent } from "react";
import { DialogFooter } from "@/components/ui/DialogFooter";
import { useCreatePartMutation, usePartCategoriesQuery, useUpdatePartMutation, type PartRow } from "@/features/admin/api/partsApi";
import { CostInput } from "@/features/admin/costs/CostGuard";
import EditDialog from "@/features/admin/products/EditDialog";
import { errorMessage } from "@/lib/errors";
import { discardDraft, useDraft } from "@/lib/useStoredState";
import ModelPicker from "./ModelPicker";
import PartStateFields from "./PartStateFields";
import { categoriesOf, categoryChoiceProblem, isBatteryCategory, partDraftProblem, partEditProblem, partPatchBody, type PartDevice } from "./partsView";

// Un nombre vide reste vide (NaN) : on ne l'envoie jamais comme 0.
const toNumber = (text: string) => (text.trim() === "" ? Number.NaN : Number(text));
const digits = (text: string) => text.replace(/\D/g, "");

// La fenêtre « Modifier » d'une pièce (la création passe par « Ajout et personnalisation », qui reprend le même
// formulaire) : le nom, la catégorie, les prix et les appareils. Le stock ne change pas ici : il bouge par un arrivage ou une
// correction, qui laissent une trace dans le journal.
export default function PartFormDialog({ open, part, onClose }: { open: boolean; part: PartRow; onClose: () => void }) {
  return (
    <EditDialog open={open} title="Modifier la pièce" sub={part.name} size="sm" onClose={onClose} closeLabel="Annuler">
      <PartForm part={part} onDone={onClose} />
    </EditDialog>
  );
}

// Le formulaire d'une pièce : sans `part`, une création (on choisit d'abord la catégorie, comme pour un produit) ;
// avec `part`, une modification. Monté seulement fenêtre ouverte : le brouillon repart à zéro à chaque ouverture.
// À la création, un stock de départ s'écrit comme un premier arrivage.
export function PartForm({
  part,
  initialModelIds = [],
  device,
  onDone,
}: {
  part?: PartRow | null;
  // Le type d'appareil à la création (16/12) : ses catégories et ses modèles seulement.
  device?: PartDevice;
  // L'appareil déjà coché à la création (« Nouvelle pièce pour ce modèle »).
  initialModelIds?: number[];
  // Appelé une fois la pièce enregistrée, avec son nom (la fenêtre de création le cite dans sa confirmation).
  onDone: (name: string) => void;
}) {
  const edited = part ?? null;
  // Une création à moitié saisie se retrouve (10/12) ; une par appareil proposé. Une modification repart de la pièce.
  const key = edited ? null : `piece:${initialModelIds.join(",")}`;
  const [fields, setFields] = useDraft(key, {
    name: edited?.name ?? "",
    categoryId: edited?.categoryId ?? (null as number | null),
    // Absent sans le code : vide, et l'enregistrement n'y touche pas.
    purchase: edited?.purchasePrice != null ? String(edited.purchasePrice) : "",
    sale: edited ? String(edited.salePrice) : "",
    stock: "0",
    modelIds: edited?.modelIds ?? initialModelIds,
    salvaged: edited?.salvaged ?? false,
    compatible: edited?.compatible ?? false,
    health: edited?.batteryHealth != null ? String(edited.batteryHealth) : "",
  });
  const patchFields = (next: Partial<typeof fields>) => setFields((current) => ({ ...current, ...next }));
  const { name, categoryId, purchase, sale, stock, modelIds, salvaged = false, compatible = false, health = "" } = fields;
  const { data: allCategories } = usePartCategoriesQuery();
  // En modification, le type est celui de la catégorie de la pièce.
  const type = device ?? allCategories?.find((category) => category.id === edited?.categoryId)?.device ?? "phone";
  const categories = allCategories && categoriesOf(allCategories, type);
  const [create, creating] = useCreatePartMutation();
  const [update, updating] = useUpdatePartMutation();
  const { isLoading, error } = edited ? updating : creating;

  const battery = isBatteryCategory(categories?.find((category) => category.id === categoryId)?.name);
  const state = { salvaged, compatible, batteryHealth: battery && health !== "" ? Number(health) : null };
  const draft = { name, purchasePrice: toNumber(purchase), salePrice: toNumber(sale), stock: toNumber(stock) };
  // En modification, on n'envoie que ce qui a changé (partPatchBody) : rien n'a changé, rien à enregistrer.
  const patch = edited ? partPatchBody(edited, { ...draft, ...state, categoryId: categoryId ?? undefined, modelIds }) : null;
  const healthProblem = (state.batteryHealth ?? 0) > 100 ? "La santé de la batterie va de 0 à 100 %." : null;
  const problem = healthProblem ?? (edited
    ? (partEditProblem(
        // Pas reçu et pas saisi (sans le code) : ce n'est pas une faute, il ne sera pas envoyé.
        edited.purchasePrice === undefined && purchase === "" ? { ...draft, purchasePrice: 0 } : draft,
      ) ?? (Object.keys(patch ?? {}).length === 0 ? "Rien n'a changé." : null))
    : (categoryChoiceProblem(categoryId) ?? partDraftProblem(draft)));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (problem || categoryId === null) return;
    try {
      if (edited) {
        await update({ id: edited.id, body: patch! }).unwrap();
      } else {
        await create({ name: name.trim(), categoryId, purchasePrice: draft.purchasePrice, salePrice: draft.salePrice, stock: draft.stock, modelIds, ...state }).unwrap();
      }
      if (key) discardDraft(key);
      onDone(name.trim());
    } catch {
      // L'erreur RTK Query est affichée sous le bouton ; le formulaire reste tel quel.
    }
  }

  const formId = useId();

  return (
    <form id={formId} onSubmit={submit} className="space-y-4" noValidate>
      <fieldset className="space-y-2">
        <legend className="label">Catégorie</legend>
        <div className="chip-scroll">
          {categories?.map((category) => (
            <button key={category.id} type="button" className="chip" aria-pressed={categoryId === category.id} onClick={() => patchFields({ categoryId: category.id })}>
              {category.name}
            </button>
          ))}
        </div>
        {categories?.length === 0 ? <p className="text-sm text-ink-muted">Aucune catégorie : créez-en une d&apos;abord dans l&apos;onglet « Catégories ».</p> : null}
      </fieldset>
      <label className="block text-sm font-semibold">
        <span className="label">Nom de la pièce</span>
        <input className="input" autoComplete="off" maxLength={80} placeholder="Batterie iPhone 13" value={name} onChange={(event) => patchFields({ name: event.target.value })} />
      </label>
      <PartStateFields value={{ salvaged, compatible, health }} onChange={patchFields} battery={battery} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          <span className="label">Prix d&apos;achat (DA)</span>
          <CostInput value={purchase} onChange={(next) => patchFields({ purchase: next })} />
        </label>
        <label className="block text-sm font-semibold">
          <span className="label">Prix de vente (DA)</span>
          <input className="input" inputMode="numeric" value={sale} onChange={(event) => patchFields({ sale: digits(event.target.value) })} />
        </label>
      </div>
      {edited ? (
        <p className="text-sm text-ink-muted">
          Le prix d&apos;achat est une moyenne recalculée à chaque arrivage : ne le changez ici que pour corriger une erreur. Le stock se change par
          « + Arrivage » ou « Journal ».
        </p>
      ) : (
        <label className="block text-sm font-semibold">
          <span className="label">Stock de départ</span>
          <input className="input w-40" inputMode="numeric" value={stock} onChange={(event) => patchFields({ stock: digits(event.target.value) })} />
        </label>
      )}
      <ModelPicker device={type} value={modelIds} onChange={(next) => patchFields({ modelIds: next })} />
      <DialogFooter>
        {problem ? <p className="w-full text-sm text-ink-muted">{problem}</p> : null}
        {error ? (
          <p role="alert" className="field-error w-full">
            {errorMessage(error)}
          </p>
        ) : null}
        {key && (name || purchase || sale) ? (
          <button type="button" className="btn btn-secondary" onClick={() => discardDraft(key)}>
            Tout effacer
          </button>
        ) : null}
        <button type="submit" form={formId} className="btn btn-primary" disabled={isLoading || problem !== null}>
          {isLoading ? "Enregistrement…" : edited ? "Enregistrer" : "Créer la pièce"}
        </button>
      </DialogFooter>
    </form>
  );
}
