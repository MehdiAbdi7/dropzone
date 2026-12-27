"use client";

import { ConditionDot } from "@/features/admin/ui/ConditionBadge";
import DocumentButtons from "@/features/admin/documents/DocumentButtons";
import { useState, type KeyboardEvent } from "react";
import Field from "@/components/ui/Field";
import { CONDITION_LABELS, INCLUDED_PREFIX, OPTION_FIELDS, type ChoiceGroup } from "@/config/catalog";
import type { ProductKind } from "@/types/api";
import { formatPrice } from "@/lib/format";
import { useChoicesQuery } from "@/features/admin/api/choicesApi";
import { type GiftOption, type VariantArrivalResult } from "@/features/admin/api/productsApi";
import { CostInput, useCosts } from "@/features/admin/costs/CostGuard";
import ChoicePicker from "./ChoicePicker";
import ConditionSheet from "./ConditionSheet";
import DealToggle from "./DealToggle";
import GiftEditor from "./GiftEditor";
import VariantArrivalDialog from "./VariantArrivalDialog";
import VariantMediaPanel from "./VariantMediaPanel";
import VariantPhones from "./VariantPhones";
import { type VariantDraft, withCondition } from "./productDraft";
import { labelChoices } from "./variantLabels";
import { marginPercent, variantTabs, type VariantTabId } from "./variantTabs";
import { useCanEdit } from "@/features/admin/ReadOnly";

type Props = {
  variant: VariantDraft;
  index: number;
  kind: ProductKind;
  canBeRefurbished: boolean;
  giftOptions: GiftOption[];
  // Les couleurs officielles du modèle choisi : proposées en premier pour l'option Couleur.
  modelColors?: string[];
  // Le produit enregistré (26/11) : l'onglet « Photos et vidéo » relit sa fiche. Absent à la création d'un produit.
  productId?: number;
  // Le nom du produit, écrit sur l'étiquette.
  productName: string;
  // Un accessoire (05/12) : seuls les choix qui distinguent les versions de sa fiche s'affichent.
  optionKeys?: string[];
  // La couleur imposée (page d'une couleur du Catalogue) : affichée, pas modifiable.
  lockedColor?: string;
  onChange: (variant: VariantDraft) => void;
  // Sans `onRemove` (ajout depuis la page d'une couleur), pas de bouton « Retirer ».
  onRemove?: () => void;
  // L'onglet ouvert d'abord : « Prix et stock » quand on vient du Stock.
  initialTab?: VariantTabId;
  // Un arrivage de neuf vient d'être enregistré (27/11) : le stock et le prix d'achat moyen d'après. La fiche met à jour ses
  // champs ET ce qu'elle croit enregistré, sinon « Enregistrer » renverrait l'ancien stock par-dessus l'arrivage.
  onArrived?: (result: VariantArrivalResult) => void;
};

type ChoiceField = { key: string; multiple?: boolean } & (
  | { group: ChoiceGroup; listId?: never }
  | { group?: never; listId: number }
);

// Une variante du formulaire, en cinq onglets (25/11) : Caractéristiques, Prix et stock, État (occasion seulement),
// Références, Cadeaux. Un seul onglet est visible, mais tous restent montés (attribut `hidden`) : ce qu'on a tapé ne
// se perd pas en changeant d'onglet. Un onglet qui a un manque (prix, boîte, garantie…) le dit par une pastille.
// Une référence par appareil en stock. Retirer un appareil (cassé, gardé…) baisse le stock d'autant à l'enregistrement.
function DeviceReferences({ variant, set }: { variant: VariantDraft; set: (patch: Partial<VariantDraft>) => void }) {
  return (
    <fieldset className="sm:col-span-2">
      <legend className="label">Appareils en stock ({variant.references.length})</legend>
      <ul className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
        {variant.references.map((reference) => (
          <li key={reference} className="flex items-center gap-1 rounded-md border border-line bg-surface py-0.5 pl-2 text-sm font-semibold">
            {reference}
            <button
              type="button"
              className="grid size-7 place-items-center rounded-md text-ink-muted hover:text-red"
              aria-label={`Retirer l'appareil ${reference}`}
              onClick={() =>
                set({
                  references: variant.references.filter((one) => one !== reference),
                  removedReferences: [...variant.removedReferences, reference],
                  stock: String(Math.max(0, Number(variant.stock) - 1)),
                })
              }
            >
              ×
            </button>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

export default function VariantEditor({
  variant,
  index,
  kind,
  canBeRefurbished,
  giftOptions,
  modelColors = [],
  productId,
  productName,
  optionKeys,
  lockedColor,
  onChange,
  onRemove,
  initialTab = "features",
  onArrived,
}: Props) {
  const [chosenTab, setChosenTab] = useState<VariantTabId>(initialTab);
  const [arrivalOpen, setArrivalOpen] = useState(false);
  // En consultation : les onglets restent utilisables, leur contenu est neutralisé.
  const canEdit = useCanEdit();
  const set = (patch: Partial<VariantDraft>) => onChange({ ...variant, ...patch });
  const id = (name: string) => `${variant.key}-${name}`;
  const refurbished = variant.condition === "refurbished";
  const { data: choiceData } = useChoicesQuery();
  const shown = (key: string) => !optionKeys || optionKeys.includes(key);
  const fields = OPTION_FIELDS[kind].filter((field) => shown(field.key));
  const ownLists = choiceData?.lists.filter((list) => list.group === null && list.kinds.includes(kind)) ?? [];
  const customLists = ownLists.filter((list) => !list.name.startsWith(INCLUDED_PREFIX) && shown(list.name));
  // Proposé pour chaque variante : deux exemplaires du même modèle ne viennent pas toujours avec la même chose.
  const includedList = ownLists.find((list) => list.name.startsWith(INCLUDED_PREFIX));

  const tabs = variantTabs(variant, { lockedColor: Boolean(lockedColor) });
  // Une affaire repassée en neuf n'a plus d'onglet État : on retombe sur le premier onglet.
  const tab = tabs.some((item) => item.id === chosenTab) ? chosenTab : "features";
  const margin = marginPercent(variant.price, variant.purchasePrice);
  // Le prix d'achat et la marge restent cachés tant que le code n'est pas tapé (27/11) : un client peut voir l'écran. Le champ
  // et la marge d'une même variante se débloquent ensemble (on tape le prix d'achat pour en lire la marge).
  const { isVisible } = useCosts();
  const costKey = `variant:${variant.key}`;
  const costsVisible = isVisible(costKey);

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const at = tabs.findIndex((item) => item.id === tab);
    const next = tabs[(at + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
    setChosenTab(next.id);
    document.getElementById(id(`tab-${next.id}`))?.focus();
  }

  function renderPicker(field: ChoiceField, only?: string[]) {
    const savedValue = variant.options[field.key] ?? "";
    const selector = "group" in field && field.group ? { group: field.group } : { listId: field.listId };
    if (field.multiple) {
      return (
        <ChoicePicker
          key={field.key}
          {...selector}
          label={field.key}
          row
          {...(only ? { only } : {})}
          multiple
          value={savedValue ? savedValue.split(" · ") : []}
          onChange={(value) => set({ options: { ...variant.options, [field.key]: value.join(" · ") } })}
        />
      );
    }
    return (
      <ChoicePicker
        key={field.key}
        {...selector}
        label={field.key}
        row
        {...(only ? { only } : {})}
        value={savedValue}
        onChange={(value) => set({ options: { ...variant.options, [field.key]: value } })}
      />
    );
  }

  return (
    <fieldset className="min-w-0 space-y-4">
      <legend className="sr-only">Variante {index + 1}</legend>

      {/* Le titre de la fenêtre dit déjà « Occasion n° 2 » : plus de bandeau coloré. Neuf ou occasion, en une ligne. */}
      {canEdit && canBeRefurbished ? (
        <div role="group" aria-label="État" className="segmented">
          {(["new", "refurbished"] as const).map((condition) => (
            <button key={condition} type="button" aria-pressed={variant.condition === condition} onClick={() => onChange(withCondition(variant, kind, condition))}>
              <ConditionDot condition={condition} />
              {CONDITION_LABELS[condition]}
            </button>
          ))}
        </div>
      ) : null}

      {/* Les onglets gardent leur place : quand ils ne tiennent pas, la barre défile, avec son trait (FitChoices). */}
      <div>
        <div role="tablist" aria-label="Parties de la variante" className="segmented" data-roomy>
          {tabs.map((item) => {
            const active = item.id === tab;
            return (
              <button
                key={item.id}
                id={id(`tab-${item.id}`)}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={id(`panel-${item.id}`)}
                tabIndex={active ? 0 : -1}
                onClick={(event) => {
                  setChosenTab(item.id);
                  // L'onglet touché se centre dans la barre : sur téléphone, le suivant apparaît à demi.
                  event.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
                }}
                onKeyDown={onTabKeyDown}
              >
                {item.label}
                {item.problems.length > 0 ? (
                  <span
                    aria-label={`À compléter : ${item.problems.join(", ")}`}
                    title={`À compléter : ${item.problems.join(", ")}`}
                    className="grid size-5 place-items-center rounded-full bg-amber text-xs font-bold text-on-brand"
                  >
                    !
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <fieldset disabled={!canEdit} className="min-w-0 pt-1">
        <div role="tabpanel" id={id("panel-features")} aria-labelledby={id("tab-features")} hidden={tab !== "features"} className="space-y-5">
          {/* Une ligne par option, séparées par un trait : le nom à gauche, toujours au même endroit, ses valeurs à droite.
              Sur téléphone le nom passe au-dessus. */}
          <div className="divide-y divide-line">
            {fields.map((field) => (
              <div key={field.key} className="py-3 first:pt-0 last:pb-0">
                {field.group === "color" && lockedColor ? (
                  <div className="gap-2 md:grid md:grid-cols-[9rem_minmax(0,1fr)] md:gap-x-4">
                    <p className="label md:pt-1.5">{field.key}</p>
                    <p className="input flex max-w-sm items-center bg-surface-2 font-semibold">{lockedColor}</p>
                  </div>
                ) : (
                  renderPicker(
                    {
                      key: field.key,
                      group: field.group,
                      multiple: choiceData?.lists.find((list) => list.group === field.group)?.multiple,
                    },
                    field.group === "color" ? modelColors : undefined,
                  )
                )}
              </div>
            ))}
            {customLists.map((list) => (
              <div key={list.id} className="py-3 last:pb-0">
                {renderPicker({ key: list.name, listId: list.id, multiple: list.multiple })}
              </div>
            ))}
            {includedList ? (
              <div className="py-3 last:pb-0">
                <ChoicePicker multiple row listId={includedList.id} label="Fourni avec" value={variant.included} onChange={(included) => set({ included })} />
              </div>
            ) : null}
          </div>

          {/* Une taille d'écran (un verre) : ses téléphones. Une coque garde la compatibilité de sa fiche. */}
          {kind === "accessory" && variant.options["Taille de l'écran"] ? (
            <VariantPhones variant={variant} id={id("phones")} onChange={(ids) => set({ compatibleModelIds: ids })} />
          ) : null}

          {/* La photo d'une couleur est de la vitrine (20/12) : elle se règle dans « Couleurs et photos » de la Vitrine. */}
        </div>

        <div role="tabpanel" id={id("panel-price")} aria-labelledby={id("tab-price")} hidden={tab !== "price"} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field id={id("price")} label="Prix de vente TTC (DA)">
              <input
                id={id("price")}
                className="input"
                inputMode="numeric"
                value={variant.price}
                onChange={(event) => set({ price: event.target.value.replace(/\D/g, "") })}
              />
            </Field>
            {/* Aussi en consultation (15/12) : le responsable commande le lit avec le code. */}
            <Field
              id={id("purchase")}
              label="Prix d'achat (DA)"
              hint="Facultatif. Caché derrière le code : sert au calcul du bénéfice."
            >
              {/* Caché sans le code, mais la valeur du formulaire reste : rien n'est effacé. */}
              <CostInput id={id("purchase")} revealKey={costKey} value={variant.purchasePrice} onChange={(purchasePrice) => set({ purchasePrice })} />
            </Field>
            <Field id={id("stock")} label={refurbished ? "Stock de cette occasion" : "Stock"}>
              <input
                id={id("stock")}
                className="input"
                inputMode="numeric"
                value={variant.stock}
                onChange={(event) => set({ stock: event.target.value.replace(/\D/g, "") })}
              />
            </Field>
          </div>
          {/* Du stock de neuf reçu à un autre prix d'achat (27/11) : on l'ajoute à cette variante, son prix d'achat devient la
              moyenne. Seulement pour un neuf déjà enregistré (l'arrivage part tout de suite à l'API). */}
          {variant.id && productId && !refurbished ? (
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className="btn btn-secondary btn-small" onClick={() => setArrivalOpen(true)}>
                + Arrivage
              </button>
              <p className="text-xs text-ink-muted">
                Du stock reçu à un autre prix d&apos;achat : le prix d&apos;achat devient la moyenne, sans créer une deuxième variante.
              </p>
              <VariantArrivalDialog
                open={arrivalOpen}
                variantId={variant.id}
                productId={productId}
                onClose={() => setArrivalOpen(false)}
                onDone={(result) => {
                  onArrived?.(result);
                  setArrivalOpen(false);
                }}
              />
            </div>
          ) : null}
          {/* La marge se lit en direct : plus besoin de la calculer de tête. */}
          {margin !== null && costsVisible ? (
            <p
              aria-live="polite"
              className="tone-note"
              data-tone={margin < 0 ? "red" : "green"}
            >
              {margin < 0 ? "Vendu sous le prix d'achat" : "Marge"} : {margin} % ({formatPrice(Number(variant.price) - Number(variant.purchasePrice))})
            </p>
          ) : null}
          {kind === "accessory" ? null : <DealToggle on={variant.featured} onChange={(featured) => set({ featured })} />}
        </div>

        {refurbished ? (
          <div role="tabpanel" id={id("panel-state")} aria-labelledby={id("tab-state")} hidden={tab !== "state"}>
            <ConditionSheet variant={variant} kind={kind} idOf={id} set={set} onChange={onChange} range />
          </div>
        ) : null}

        <div role="tabpanel" id={id("panel-refs")} aria-labelledby={id("tab-refs")} hidden={tab !== "refs"}>
          <div className="grid gap-4 sm:grid-cols-2">
            {variant.id && variant.reference ? (
              <div className="sm:col-span-2">
                <DocumentButtons docs={labelChoices([variant], productName)} />
              </div>
            ) : null}
            {variant.references.length > 0 ? <DeviceReferences variant={variant} set={set} /> : null}
            <Field id={id("warranty")} label="Garantie (1 à 36 mois)">
              <input
                id={id("warranty")}
                className="input"
                inputMode="numeric"
                value={variant.warrantyMonths}
                onChange={(event) => set({ warrantyMonths: event.target.value.replace(/\D/g, "").slice(0, 2) })}
              />
            </Field>
            <Field id={id("reference")} label="Référence (code-barres de l'étiquette)">
              <input
                id={id("reference")}
                className="input uppercase"
                maxLength={20}
                placeholder="Numéro donné automatiquement"
                value={variant.reference}
                onChange={(event) => set({ reference: event.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "") })}
              />
            </Field>
            {variant.condition === "refurbished" ? (
              <Field id={id("serial")} label="IMEI / N° de série (facultatif)">
                <input
                  id={id("serial")}
                  className="input uppercase"
                  inputMode="text"
                  autoComplete="off"
                  maxLength={40}
                  value={variant.serialNumber}
                  onChange={(event) => set({ serialNumber: event.target.value.toUpperCase().replace(/[^A-Z0-9 -]/g, "") })}
                />
              </Field>
            ) : null}
            <ChoicePicker
              group="origin"
              label="Origine (facultatif)"
              value={variant.origin}
              onChange={(origin) => set({ origin })}
            />
          </div>
        </div>

        {lockedColor ? null : (
          <div role="tabpanel" id={id("panel-gifts")} aria-labelledby={id("tab-gifts")} hidden={tab !== "gifts"}>
            <GiftEditor variant={variant} giftOptions={giftOptions} onChange={(gifts) => set({ gifts })} />
          </div>
        )}

        {lockedColor ? null : (
          <div role="tabpanel" id={id("panel-media")} aria-labelledby={id("tab-media")} hidden={tab !== "media"}>
            <VariantMediaPanel variant={variant} productId={productId} />
          </div>
        )}
      </fieldset>
      {/* Retirer est tout en bas (20/12) : ce n'est pas la première chose à proposer. */}
      {canEdit && onRemove ? (
        <button type="button" className="btn btn-danger" onClick={onRemove}>
          Retirer cette variante
        </button>
      ) : null}
    </fieldset>
  );
}
