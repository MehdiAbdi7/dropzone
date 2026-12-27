"use client";

import { useEffect, useMemo, useState } from "react";
import Window, { WindowBody, WindowHead } from "@/components/ui/Window";
import { swatchOf } from "@/config/colors";
import { formatPrice } from "@/lib/format";
import type { ProductStatus } from "@/types/api";
import DealToggle from "../products/DealToggle";
import { Tile } from "../products/DeviceSheet";
import type { ProductDraft, VariantDraft } from "../products/productDraft";
import { usePalette } from "../usePalette";
import { accessoryProblems } from "./accessoryRules";
import AccessorySheet from "./AccessorySheet";
import { valuesOf } from "./accessoryVersions";
import { COLOR_AXIS } from "./tableRules";

type Props = {
  draft: ProductDraft;
  set: (patch: Partial<ProductDraft>) => void;
  typeName: string | null;
  makerName: string | null;
  photo: File | null;
  onPhoto: (file: File | null) => void;
  onChooseType: () => void;
  onOpenVariant: (key: string) => void;
  onClose: () => void;
  onCreate: () => void;
  isSaving: boolean;
  error: string | null;
};

const total = (variants: VariantDraft[]) => variants.reduce((sum, variant) => sum + Number(variant.stock || 0), 0);

// Créer un accessoire (27/12, comme la maquette) : la photo et le nom en haut, les versions en tableau, et à droite ce qui
// sera créé.
export default function AccessoryWindow({ draft, set, typeName, makerName, photo, onPhoto, onChooseType, onOpenVariant, onClose, onCreate, isSaving, error }: Props) {
  const palette = usePalette();
  const [tried, setTried] = useState(false);
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const problems = accessoryProblems(draft);
  const versions = draft.variants.length;
  const pieces = total(draft.variants);
  const colors = valuesOf(draft.variants, COLOR_AXIS);
  const prices = draft.variants.map((variant) => Number(variant.price)).filter((price) => price > 0);
  const range = prices.length === 0 ? "" : Math.min(...prices) === Math.max(...prices) ? formatPrice(prices[0]!) : `de ${formatPrice(Math.min(...prices))} à ${formatPrice(Math.max(...prices))}`;
  const setAll = (patch: Partial<VariantDraft>) => set({ variants: draft.variants.map((variant) => ({ ...variant, ...patch })) });
  const label = versions > 1 ? `Créer les ${versions} versions` : "Créer l'accessoire";

  function create() {
    setTried(true);
    if (problems.length === 0) onCreate();
  }

  return (
    <Window
      open
      size="lg"
      label="Nouvel accessoire"
      onClose={onClose}
      end={
        <div className="lot-foot">
          <p className="min-w-0 flex-1 text-sm" aria-live="polite">
            {error ? (
              <span className="font-semibold text-red">{error}</span>
            ) : problems.length > 0 ? (
              <span className={tried ? "font-semibold text-amber" : "text-ink-muted"}>Il manque {problems.join(", ")}</span>
            ) : (
              <span className="font-semibold">
                {pieces} pièce{pieces > 1 ? "s" : ""} au stock
              </span>
            )}
          </p>
          <button type="button" className="btn max-md:hidden" onClick={onClose}>
            Annuler
          </button>
          <button type="button" className="btn btn-primary max-md:w-full" disabled={isSaving} onClick={create}>
            {isSaving ? "Création…" : label}
          </button>
        </div>
      }
    >
      <WindowHead title="Nouvel accessoire" sub={draft.name || typeName || "Accessoire"} closeLabel="Annuler" onClose={onClose} />
      <WindowBody>
        {/* Entrée dans un champ ne doit pas envoyer le formulaire de la page. */}
        <div className="lot" onKeyDown={(event) => event.key === "Enter" && (event.target as HTMLElement).tagName === "INPUT" && event.preventDefault()}>
          <div className="space-y-3">
            <div className="acc-head">
              <label className="acc-cover">
                {preview ? (
                  // Une image du téléphone, pas encore envoyée : next/image n'a rien à optimiser.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview} alt="Photo principale" />
                ) : (
                  <span>+ Photo</span>
                )}
                <input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" aria-label="Photo principale" onChange={(event) => onPhoto(event.target.files?.[0] ?? null)} />
              </label>
              <Tile name="Type" value={typeName ?? ""} onClick={onChooseType} />
              <Tile name="Marque" value={makerName ?? ""} empty="Sans marque" onClick={onChooseType} />
              <label className="lot-money acc-name-field">
                Nom
                <input value={draft.name} onChange={(event) => set({ name: event.target.value })} maxLength={120} />
              </label>
              <label className="lot-money acc-text-field">
                Description
                <input value={draft.description} placeholder="Facultatif" onChange={(event) => set({ description: event.target.value })} />
              </label>
            </div>
            <AccessorySheet bare draft={draft} set={set} typeName={typeName} tiles={null} onOpenVariant={onOpenVariant} />
          </div>

          <aside className="lot-receipt">
            <h3>Sera créé</h3>
            <p className="text-sm text-ink-muted">{[`${versions} version${versions > 1 ? "s" : ""}`, `${pieces} pièce${pieces > 1 ? "s" : ""}`, range].filter(Boolean).join(", ")}</p>
            {colors.length > 0 ? (
              <ul>
                {colors.map((color) => (
                  <li key={color}>
                    <span className="lot-swatch" style={{ background: swatchOf(color, palette) ?? "transparent" }} aria-hidden="true" />
                    {color}
                    <span className="ml-auto tabular-nums">× {total(draft.variants.filter((variant) => variant.options[COLOR_AXIS] === color))}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="border-t border-line pt-3 text-sm text-ink-muted">
              <strong className="block text-base text-ink">
                {versions} référence{versions > 1 ? "s" : ""}
              </strong>
              Une par version, la même pour les pièces identiques.
            </p>
            <div className="lot-site">
              <DealToggle on={draft.variants.every((variant) => variant.featured)} onChange={(featured) => setAll({ featured })} />
              <div role="group" aria-label="Statut" className="segmented">
                {(["published", "draft"] as ProductStatus[]).map((status) => (
                  <button key={status} type="button" aria-pressed={draft.variants.every((variant) => variant.status === status)} onClick={() => setAll({ status })}>
                    {status === "published" ? "Publiée" : "Brouillon"}
                  </button>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </WindowBody>
    </Window>
  );
}
