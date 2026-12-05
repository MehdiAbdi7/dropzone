"use client";

import { useState } from "react";
import { CostInput } from "@/features/admin/costs/CostGuard";
import { useCanEdit } from "@/features/admin/ReadOnly";
import type { VariantDraft } from "../products/productDraft";
import { versionLabel } from "./accessoryRules";
import { applyAll, fillEmpty, type Bulk } from "./accessoryVersions";

const digits = (text: string) => text.replace(/\D/g, "");

// Les versions d'un accessoire en lignes : le prix et le stock se tapent sur place, « Détails » ouvre le reste. En tête,
// le prix et le stock communs : quitter un champ remplit les versions vides, « Appliquer à toutes » remplace.
export default function VersionList({
  variants,
  bulk,
  onBulk,
  onChange,
  onOpen,
}: {
  variants: VariantDraft[];
  // Le prix et le stock communs vivent dans la page : les versions créées ensuite les reçoivent aussi.
  bulk: Bulk;
  onBulk: (bulk: Bulk) => void;
  onChange: (variants: VariantDraft[]) => void;
  onOpen: (key: string) => void;
}) {
  const canEdit = useCanEdit();
  const [confirmAll, setConfirmAll] = useState(false);
  // La version enregistrée dont on confirme le retrait.
  const [removing, setRemoving] = useState<string | null>(null);
  const typed = Boolean(bulk.price || bulk.stock || bulk.purchasePrice);

  const patch = (key: string, change: Partial<VariantDraft>) =>
    onChange(variants.map((v) => (v.key === key ? { ...v, ...change } : v)));
  const remove = (key: string) => {
    setRemoving(null);
    onChange(variants.filter((v) => v.key !== key));
  };

  return (
    <section aria-label="Les versions" className="space-y-3 rounded-xl border border-line bg-surface p-4 sm:p-5">
      <h2 className="font-display text-base font-bold">
        {variants.length} version{variants.length > 1 ? "s" : ""}
      </h2>

      {canEdit ? (
        <div className="space-y-3 rounded-lg border border-line bg-surface-2/50 p-3">
          <p className="font-semibold">Prix et stock pour toutes</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" onBlur={() => onChange(fillEmpty(variants, bulk))}>
            <label className="block">
              <span className="label">Prix (DA)</span>
              <input
                className="input"
                inputMode="numeric"
                value={bulk.price ?? ""}
                onChange={(event) => onBulk({ ...bulk, price: digits(event.target.value) })}
              />
            </label>
            <label className="block">
              <span className="label">Stock</span>
              <input
                className="input"
                inputMode="numeric"
                value={bulk.stock ?? ""}
                onChange={(event) => onBulk({ ...bulk, stock: digits(event.target.value) })}
              />
            </label>
            <div className="col-span-2 sm:col-span-1">
              <label htmlFor="accessory-bulk-purchase" className="label">
                Prix d&apos;achat (DA)
              </label>
              <CostInput
                id="accessory-bulk-purchase"
                revealKey="accessory:bulk"
                className="input w-full"
                value={bulk.purchasePrice ?? ""}
                onChange={(purchasePrice) => onBulk({ ...bulk, purchasePrice })}
              />
            </div>
          </div>
          <p className="text-xs text-ink-muted">Remplit les versions encore vides.</p>
          {confirmAll ? (
            <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold">Remplacer ce qui est déjà tapé sur les {variants.length} versions ?</span>
              <button
                type="button"
                className="btn btn-primary btn-small"
                onClick={() => {
                  onChange(applyAll(variants, bulk));
                  setConfirmAll(false);
                }}
              >
                Oui, remplacer
              </button>
              <button type="button" className="btn btn-small" onClick={() => setConfirmAll(false)}>
                Non
              </button>
            </div>
          ) : variants.length > 1 ? (
            <button type="button" className="btn btn-secondary btn-small" disabled={!typed} onClick={() => setConfirmAll(true)}>
              Appliquer à toutes
            </button>
          ) : null}
        </div>
      ) : null}

      <ul className="divide-y divide-line">
        {variants.map((variant) => {
          const label = versionLabel(variant.options);
          return (
            <li key={variant.key} className="grid grid-cols-2 items-end gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_8rem_6rem_auto]">
              <p className="col-span-2 min-w-0 self-center font-semibold break-words sm:col-span-1">
                {label}
                {variant.status === "draft" ? (
                  <span className="ml-2 rounded bg-amber-soft px-1.5 py-0.5 text-xs">Brouillon</span>
                ) : null}
              </p>
              <label className="block">
                <span className="text-xs text-ink-muted">Prix (DA)</span>
                <input
                  aria-label={`Prix de ${label}`}
                  className="input min-h-9 py-1"
                  inputMode="numeric"
                  disabled={!canEdit}
                  value={variant.price}
                  onChange={(event) => patch(variant.key, { price: digits(event.target.value) })}
                />
              </label>
              <label className="block">
                <span className="text-xs text-ink-muted">Stock</span>
                <input
                  aria-label={`Stock de ${label}`}
                  className="input min-h-9 py-1"
                  inputMode="numeric"
                  disabled={!canEdit}
                  value={variant.stock}
                  onChange={(event) => patch(variant.key, { stock: digits(event.target.value) })}
                />
              </label>
              {/* Hors de tout bloc désactivé : en consultation, les détails s'ouvrent et se lisent. */}
              <div className="col-span-2 flex justify-end gap-2 sm:col-span-1">
                <button type="button" className="btn btn-secondary btn-small" onClick={() => onOpen(variant.key)}>
                  Détails
                </button>
                {canEdit && variants.length > 1 ? (
                  <button
                    type="button"
                    className="btn btn-small border-red text-red"
                    aria-label={`Retirer ${label}`}
                    onClick={() => (variant.id ? setRemoving(variant.key) : remove(variant.key))}
                  >
                    Retirer
                  </button>
                ) : null}
              </div>
              {removing === variant.key ? (
                <div role="alert" className="col-span-full flex flex-wrap items-center gap-2 rounded-lg border border-red bg-red-soft p-3 text-sm">
                  <span className="font-semibold text-red">Retirer cette version enregistrée ? Elle disparaîtra à l&apos;enregistrement.</span>
                  <button type="button" className="btn btn-danger btn-small" onClick={() => remove(variant.key)}>
                    Oui, retirer
                  </button>
                  <button type="button" className="btn btn-small" onClick={() => setRemoving(null)}>
                    Non
                  </button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
