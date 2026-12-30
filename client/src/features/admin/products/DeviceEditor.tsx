"use client";

import { splitTotal, withCountryCount } from "./originSplit";
import type { PickedUsage } from "@/features/shop/usage";
import { useState } from "react";
import DevicePhoto from "@/features/admin/ui/DevicePhoto";
import { CONDITION_LABELS } from "@/config/catalog";
import { swatchOf } from "@/config/colors";
import type { GiftOption, VariantArrivalResult } from "@/features/admin/api/productsApi";
import { useCosts } from "@/features/admin/costs/CostGuard";
import DocumentButtons from "@/features/admin/documents/DocumentButtons";
import { useCanEdit } from "@/features/admin/ReadOnly";
import { formatPrice } from "@/lib/format";
import type { ProductKind, ProductStatus } from "@/types/api";
import { usePalette } from "../usePalette";
import ChoicePicker from "./ChoicePicker";
import DealToggle from "./DealToggle";
import DeviceSheet, { type SheetItem } from "./DeviceSheet";
import { type VariantDraft } from "./productDraft";
import VariantArrivalDialog from "./VariantArrivalDialog";
import { labelChoices } from "./variantLabels";
import VariantMediaPanel from "./VariantMediaPanel";
import { marginPercent } from "./variantTabs";

function withoutOne(variant: VariantDraft, reference: string) {
  const origin = variant.unitOrigins[reference];
  const part = variant.origins.find((one) => one.origin === origin);
  if (!part) return {};
  const origins = withCountryCount(variant.origins, origin, part.quantity - 1);
  return { origins, origin: origins.length === 1 ? origins[0].origin : "" };
}

type Props = {
  usage?: string;
  onUses?: (next: PickedUsage[]) => void;
  variant: VariantDraft;
  kind: ProductKind;
  giftOptions: GiftOption[];
  // Les couleurs du modèle, proposées d'abord, et leurs photos.
  modelColors: string[];
  colorPhotos: Record<string, string>;
  // Absent à la création d'un produit : pas encore de photos propres à l'exemplaire ni d'arrivage.
  productId?: number;
  productName: string;
  onChange: (variant: VariantDraft) => void;
  onRemove: () => void;
  // Un arrivage de neuf vient d'être enregistré (27/11) : la fiche reprend le stock et le prix d'achat moyen.
  onArrived: (result: VariantArrivalResult) => void;
};

// Modifier un appareil (27/12) : la même feuille que « Ajouter au stock », sur une seule variante, avec en plus ce qui
// n'existe qu'une fois enregistré (références des appareils, étiquettes, photos, arrivage).
export default function DeviceEditor({ usage, onUses, variant, kind, giftOptions, modelColors, colorPhotos, productId, productName, onChange, onRemove, onArrived }: Props) {
  const [arrivalOpen, setArrivalOpen] = useState(false);
  const canEdit = useCanEdit();
  const locked = !canEdit;
  const palette = usePalette();
  const { isVisible } = useCosts();
  const revealKey = `variant:${variant.key}`;
  const refurbished = variant.condition === "refurbished";
  const set = (patch: Partial<VariantDraft>) => onChange({ ...variant, ...patch });
  const color = variant.options.Couleur ?? "";
  const stock = Number(variant.stock || 0);
  const setStock = (value: number) => set({ stock: String(Math.max(0, Math.min(value, 999))) });
  const mixed = variant.origins.length > 1;
  const margin = marginPercent(variant.price, variant.purchasePrice);
  const swatch = <span className="lot-swatch" style={{ background: swatchOf(color, palette) ?? "transparent" }} aria-hidden="true" />;

  const more: SheetItem[] = [
    {
      name: "Référence",
      value: variant.reference,
      empty: "Automatique",
      content: (
        <input
          aria-label="Référence (code-barres de l'étiquette)"
          className="input uppercase"
          maxLength={20}
          placeholder="Numéro donné automatiquement"
          value={variant.reference}
          onChange={(event) => set({ reference: event.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "") })}
        />
      ),
    },
    ...(refurbished
      ? [{
          name: "IMEI / N° de série",
          value: variant.serialNumber,
          content: (
            <input
              aria-label="IMEI ou numéro de série"
              className="input uppercase"
              autoComplete="off"
              maxLength={40}
              value={variant.serialNumber}
              onChange={(event) => set({ serialNumber: event.target.value.toUpperCase().replace(/[^A-Z0-9 -]/g, "") })}
            />
          ),
        }]
      : []),
    { name: "Photos et vidéo", value: "", empty: "Ouvrir", content: <VariantMediaPanel variant={variant} productId={productId} /> },
  ];

  return (
    <>
      <DeviceSheet
        usage={usage}
        onUses={onUses}
        kind={kind}
        variant={variant}
        update={(change) => onChange(change(variant))}
        giftOptions={giftOptions}
        revealKey={revealKey}
        locked={locked}
        more={more}
        windows={[
          {
            name: "Couleur",
            value: color,
            content: (
              <div className="min-h-[22rem]">
                <ChoicePicker group="color" label="Couleur" only={modelColors} value={color} onChange={(value) => set({ options: { ...variant.options, Couleur: value } })} />
              </div>
            ),
          },
        ]}
        top={(open) => (
          <>
            <fieldset disabled={locked} className="lot-solo">
              <div className="lot-color">
                <span className="lot-photo">
                  {colorPhotos[color] ? <DevicePhoto name={productName} src={colorPhotos[color]} alt="" sizes="160px" className="p-0" /> : swatch}
                </span>
                <span className="lot-name">
                  {colorPhotos[color] ? swatch : null}
                  {color || "Sans couleur"}
                </span>
                <span className="lot-stepper">
                  <button type="button" aria-label="Un de moins" onClick={() => setStock(stock - 1)}>−</button>
                  <input aria-label="Stock" inputMode="numeric" placeholder="0" value={variant.stock} onChange={(event) => set({ stock: event.target.value.replace(/\D/g, "") })} />
                  <button type="button" aria-label="Un de plus" onClick={() => setStock(stock + 1)}>+</button>
                </span>
              </div>
            </fieldset>
            {mixed ? (
              <button type="button" className={`lot-add ${splitTotal(variant.origins) === stock ? "" : "text-amber"}`} onClick={() => open("Origine")}>
                Quantités par pays : {splitTotal(variant.origins)} sur {stock}
              </button>
            ) : null}
            <button type="button" className="lot-add" onClick={() => open("Couleur")}>Changer de couleur</button>
            {/* Du neuf reçu à un autre prix d'achat (27/11) : le prix d'achat devient la moyenne. */}
            {canEdit && variant.id && productId && !refurbished && !mixed ? (
              <>
                <button type="button" className="lot-add" onClick={() => setArrivalOpen(true)}>+ Arrivage à un autre prix d&apos;achat</button>
                <VariantArrivalDialog
                  open={arrivalOpen}
                  variantId={variant.id}
                  productId={productId}
                  onClose={() => setArrivalOpen(false)}
                  onDone={(result) => {
                    onArrived(result);
                    setArrivalOpen(false);
                  }}
                />
              </>
            ) : null}
          </>
        )}
        underPrice={
          margin !== null && isVisible(revealKey) ? (
            <p aria-live="polite" className="tone-note" data-tone={margin < 0 ? "red" : "green"}>
              {margin < 0 ? "Vendu sous le prix d'achat" : "Marge"} : {margin} % ({formatPrice(Number(variant.price) - Number(variant.purchasePrice))})
            </p>
          ) : null
        }
        bottom={
          variant.references.length > 0 || (variant.id && variant.reference) ? (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {variant.references.length > 0 ? (
                <ul className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto" aria-label={`Appareils en stock : ${variant.references.length}`}>
                  {variant.references.map((reference) => (
                    <li key={reference} className="flex items-center gap-1 rounded-md border border-line bg-surface pl-2 text-sm font-semibold">
                      {reference}
                      {variant.unitOrigins[reference] ? <span className="font-normal text-ink-muted">{variant.unitOrigins[reference]}</span> : null}
                      <button
                        type="button"
                        className="grid size-9 place-items-center rounded-md text-ink-muted hover:text-red"
                        aria-label={`Retirer l'appareil ${reference}`}
                        disabled={locked}
                        onClick={() =>
                          set({
                            references: variant.references.filter((one) => one !== reference),
                            removedReferences: [...variant.removedReferences, reference],
                            stock: String(Math.max(0, stock - 1)),
                            // L'appareil retiré quitte aussi le compte de son pays.
                            ...(mixed ? withoutOne(variant, reference) : {}),
                          })
                        }
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              {variant.id && variant.reference ? <DocumentButtons docs={labelChoices([variant], productName)} /> : null}
            </div>
          ) : null
        }
        aside={
          <>
              <fieldset disabled={locked} className="grid min-w-0 gap-2">
                <DealToggle on={variant.featured} onChange={(featured) => set({ featured })} />
                <div role="group" aria-label="Statut" className="segmented">
                  {(["published", "draft"] as ProductStatus[]).map((status) => (
                    <button key={status} type="button" aria-pressed={variant.status === status} onClick={() => set({ status })}>
                      {status === "published" ? "Publiée" : "Brouillon"}
                    </button>
                  ))}
                </div>
              </fieldset>
              {variant.status === "draft" ? <p className="text-xs text-ink-muted">Invisible dans la boutique et impossible à vendre, même au comptoir.</p> : null}
              {canEdit ? (
                <button type="button" className="btn btn-danger btn-small" onClick={onRemove}>
                  Retirer cette {CONDITION_LABELS[variant.condition] === CONDITION_LABELS.new ? "variante" : "occasion"}
                </button>
              ) : null}
          </>
        }
      />
    </>
  );
}
