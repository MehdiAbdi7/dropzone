"use client";

import { useState } from "react";
import ProductImage from "@/components/ui/ProductImage";
import Window, { WindowBody, WindowHead } from "@/components/ui/Window";
import { OPTION_FIELDS } from "@/config/catalog";
import { swatchOf } from "@/config/colors";
import type { GiftOption } from "@/features/admin/api/productsApi";
import type { ProductKind, ProductStatus } from "@/types/api";
import ChoicePicker from "./ChoicePicker";
import ConditionSwitch from "./ConditionSwitch";
import DealToggle from "./DealToggle";
import DeviceSheet from "./DeviceSheet";
import { lotProblems, lotTotal, lotVariants, type ColorCounts } from "./lot";
import { emptyVariant, type VariantDraft, withCondition } from "./productDraft";
import { variantFacts } from "./variantFacts";
import { usePalette } from "../usePalette";

type Props = {
  kind: ProductKind;
  condition: "new" | "refurbished";
  modelColors: string[];
  // La photo de chaque couleur du modèle, quand le magasin l'a mise.
  colorPhotos?: Record<string, string>;
  // La couleur déjà posée (« + Occasion » depuis la page d'une couleur).
  color?: string;
  giftOptions: GiftOption[];
  productName: string;
  isSaving: boolean;
  error: string | null;
  onClose: () => void;
  onCreate: (variants: VariantDraft[]) => void;
};

// Ajouter des appareils au stock (27/12) : on compte chaque couleur, on remplit la fiche une fois, et chaque couleur comptée
// devient une variante. Chaque appareil reçoit sa référence à l'enregistrement.
export default function LotCreator({ kind, condition, modelColors, colorPhotos = {}, color, giftOptions, productName, isSaving, error, onClose, onCreate }: Props) {
  const [template, setTemplate] = useState(() => emptyVariant(condition, kind));
  const [counts, setCounts] = useState<ColorCounts>(color ? { [color]: 1 } : {});
  const [extra, setExtra] = useState<string[]>([]);
  const [tried, setTried] = useState(false);
  const palette = usePalette();

  const set = (patch: Partial<VariantDraft>) => setTemplate((current) => ({ ...current, ...patch }));
  const hasColor = OPTION_FIELDS[kind].some((field) => field.group === "color");
  const colors = hasColor ? [...new Set([...modelColors, ...(color ? [color] : []), ...extra])] : [""];
  const total = lotTotal(counts);
  const problems = lotProblems(template, counts, kind);
  const made = lotVariants(template, counts);
  const digits = (value: string) => value.replace(/\D/g, "");
  const colorCount = (name: string) => counts[name] ?? 0;
  const setCount = (name: string, value: number) => setCounts((current) => ({ ...current, [name]: Math.max(0, Math.min(value, 999)) }));
  const facts = variantFacts(kind, template);

  function create() {
    setTried(true);
    if (problems.length === 0) onCreate(made);
  }

  return (
    <Window
      open
      size="lg"
      label={`Ajouter au stock : ${productName}`}
      onClose={onClose}
      end={
        <div className="lot-foot">
          <p className="min-w-0 flex-1 text-sm" aria-live="polite">
            {error ? (
              <span className="font-semibold text-red">{error}</span>
            ) : problems.length > 0 ? (
              <span className={tried ? "font-semibold text-amber" : "text-ink-muted"}>{problems[0]}</span>
            ) : (
              <span className="font-semibold">{total} appareil{total > 1 ? "s" : ""}, une référence chacun</span>
            )}
          </p>
          <button type="button" className="btn max-md:hidden" onClick={onClose}>Annuler</button>
          <button type="button" className="btn btn-primary max-md:w-full" disabled={isSaving} onClick={create}>
            {isSaving ? "Création…" : made.length > 1 ? `Créer les ${made.length} variantes` : "Créer la variante"}
          </button>
        </div>
      }
    >
      <WindowHead title="Ajouter au stock" sub={productName} closeLabel="Annuler" onClose={onClose}>
        <ConditionSwitch value={template.condition} onChange={(value) => setTemplate((current) => withCondition(current, kind, value))} />
      </WindowHead>
      <WindowBody>
        <DeviceSheet
          kind={kind}
          variant={template}
          update={setTemplate}
          giftOptions={giftOptions}
          revealKey="lot"
          windows={hasColor ? [{ name: "Autre couleur", value: "", content: (
            <div className="min-h-[22rem]">
              <ChoicePicker multiple dropdown inline group="color" label="Autre couleur" value={extra} onChange={setExtra} />
            </div>
          ) }] : []}
          top={(open) => (
            <>
            <div className="lot-top">
              <span className="label mb-0">{hasColor ? "Couleurs et nombre" : "Nombre"}</span>
              {hasColor ? <button type="button" className="lot-add" onClick={() => open("Autre couleur")}>+ Autre couleur</button> : null}
            </div>
            <ul className="lot-shelf">
              {colors.map((name) => (
                <li key={name || "quantite"} className="lot-color" data-on={colorCount(name) > 0 || undefined}>
                  {name ? (
                    <span className="lot-photo">
                      {colorPhotos[name] ? <ProductImage offline src={colorPhotos[name]} alt="" sizes="160px" className="p-0" /> : <span className="lot-swatch" style={{ background: swatchOf(name, palette) ?? "transparent" }} />}
                    </span>
                  ) : null}
                  <span className="lot-name">
                    {name && colorPhotos[name] ? <span className="lot-swatch" style={{ background: swatchOf(name, palette) ?? "transparent" }} aria-hidden="true" /> : null}
                    {name || "Appareils"}
                  </span>
                  <span className="lot-stepper">
                    <button type="button" aria-label={`Un de moins : ${name || "appareils"}`} onClick={() => setCount(name, colorCount(name) - 1)}>−</button>
                    <input aria-label={`Quantité : ${name || "appareils"}`} inputMode="numeric" placeholder="0" value={colorCount(name) || ""} onChange={(event) => setCount(name, Number(digits(event.target.value)))} />
                    <button type="button" aria-label={`Un de plus : ${name || "appareils"}`} onClick={() => setCount(name, colorCount(name) + 1)}>+</button>
                  </span>
                </li>
              ))}
            </ul>

            </>
          )}
          aside={
            <>
            <h3>Sera créé</h3>
            <p className="text-sm text-ink-muted">{facts}</p>
            {total > 0 ? (
              <ul>
                {colors.filter((name) => colorCount(name) > 0).map((name) => (
                  <li key={name || "quantite"}>
                    {name ? <span className="lot-swatch" style={{ background: swatchOf(name, palette) ?? "transparent" }} aria-hidden="true" /> : null}
                    {name || "Appareils"}
                    <span className="ml-auto tabular-nums">× {colorCount(name)}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="border-t border-line pt-3 text-sm text-ink-muted">
              <strong className="block text-base text-ink">{total > 0 ? `${total} référence${total > 1 ? "s" : ""}` : "Pas encore de référence"}</strong>
              Une par appareil, donnée automatiquement.
            </p>
            <div className="lot-site">
              <DealToggle on={template.featured} onChange={(featured) => set({ featured })} />
              <div role="group" aria-label="Statut" className="segmented">
                {(["published", "draft"] as ProductStatus[]).map((status) => (
                  <button key={status} type="button" aria-pressed={template.status === status} onClick={() => set({ status })}>
                    {status === "published" ? "Publiée" : "Brouillon"}
                  </button>
                ))}
              </div>
            </div>
            </>
          }
        />
      </WindowBody>
    </Window>
  );
}
