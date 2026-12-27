"use client";

import { useState, type ReactNode } from "react";
import ProductImage from "@/components/ui/ProductImage";
import Window, { WindowBody, WindowHead } from "@/components/ui/Window";
import { CONDITION_LABELS, INCLUDED_PREFIX, OPTION_FIELDS, type ChoiceGroup } from "@/config/catalog";
import { swatchOf } from "@/config/colors";
import { useChoicesQuery } from "@/features/admin/api/choicesApi";
import type { GiftOption } from "@/features/admin/api/productsApi";
import { CostInput } from "@/features/admin/costs/CostGuard";
import { ConditionDot } from "@/features/admin/ui/ConditionBadge";
import { batteryText } from "@/lib/battery";
import { formatPrice } from "@/lib/format";
import type { ProductKind, ProductStatus } from "@/types/api";
import BatteryField from "./BatteryField";
import ChoicePicker from "./ChoicePicker";
import { PartOriginPicker } from "./ConditionSheet";
import DealToggle from "./DealToggle";
import EditDialog from "./EditDialog";
import GiftEditor from "./GiftEditor";
import { lotProblems, lotTotal, lotVariants, type ColorCounts } from "./lot";
import MarkPlacer from "./MarkPlacer";
import { emptyVariant, type VariantDraft, withCondition, withDefects, withReplacedParts } from "./productDraft";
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

// Les choix montrés d'office, en puces ; les autres sont des tuiles « Facultatif ».
const CHIP_KEYS = ["Processeur", "RAM", "Stockage"];

// Ajouter des appareils au stock (27/12) : on compte chaque couleur, on remplit la fiche une fois, et chaque couleur comptée
// devient une variante. Chaque appareil reçoit sa référence à l'enregistrement.
export default function LotCreator({ kind, condition, modelColors, colorPhotos = {}, color, giftOptions, productName, isSaving, error, onClose, onCreate }: Props) {
  const [template, setTemplate] = useState(() => emptyVariant(condition, kind));
  const [counts, setCounts] = useState<ColorCounts>(color ? { [color]: 1 } : {});
  const [extra, setExtra] = useState<string[]>([]);
  const [tried, setTried] = useState(false);
  // La petite fenêtre ouverte : le nom de la tuile touchée.
  const [asked, setAsked] = useState<string | null>(null);
  const { data: choices } = useChoicesQuery();
  const palette = usePalette();

  const set = (patch: Partial<VariantDraft>) => setTemplate((current) => ({ ...current, ...patch }));
  const id = (name: string) => `lot-${name}`;
  const refurbished = template.condition === "refurbished";
  const hasColor = OPTION_FIELDS[kind].some((field) => field.group === "color");
  const colors = hasColor ? [...new Set([...modelColors, ...(color ? [color] : []), ...extra])] : [""];
  const fields = OPTION_FIELDS[kind].filter((field) => field.group !== "color");
  const chipFields = fields.filter((field) => CHIP_KEYS.includes(field.key));
  const ownLists = choices?.lists.filter((list) => list.group === null && list.kinds.includes(kind)) ?? [];
  const customLists = ownLists.filter((list) => !list.name.startsWith(INCLUDED_PREFIX));
  const includedList = ownLists.find((list) => list.name.startsWith(INCLUDED_PREFIX));
  const total = lotTotal(counts);
  const problems = lotProblems(template, counts);
  const made = lotVariants(template, counts);
  const colorCount = (name: string) => counts[name] ?? 0;
  const setCount = (name: string, value: number) => setCounts((current) => ({ ...current, [name]: Math.max(0, Math.min(value, 999)) }));
  const option = (key: string) => template.options[key] ?? "";
  const setOption = (key: string, value: string) => set({ options: { ...template.options, [key]: value } });
  const digits = (value: string) => value.replace(/\D/g, "");
  const isMultiple = (group: ChoiceGroup) => Boolean(choices?.lists.find((list) => list.group === group)?.multiple);
  const low = Number(template.batteryHealth);
  const facts = [
    CONDITION_LABELS[template.condition],
    ...fields.map((field) => option(field.key)),
    refurbished && low > 0 ? `batterie ${batteryText(low, Number(template.batteryHealthMax) || null)}` : "",
    refurbished && template.withBox !== null ? (template.withBox ? "avec sa boîte" : "sans boîte") : "",
    Number(template.price) > 0 ? formatPrice(Number(template.price)) : "",
  ].filter(Boolean);

  // Les tuiles « Facultatif » : ce qu'elles montrent, et ce que leur petite fenêtre propose.
  const picker = (key: string, source: { group: ChoiceGroup } | { listId: number }, multiple: boolean) =>
    multiple ? (
      <ChoicePicker {...source} label={key} multiple value={option(key) ? option(key).split(" · ") : []} onChange={(values) => setOption(key, values.join(" · "))} />
    ) : (
      <ChoicePicker {...source} label={key} value={option(key)} onChange={(value) => setOption(key, value)} />
    );
  const extras: { name: string; value: string; content: ReactNode }[] = [
    ...(refurbished
      ? [{
          name: "Note d'état",
          value: template.grade ? `${template.grade}/10` : "",
          content: (
            <select aria-label="Note d'état sur 10" className="input" value={template.grade} onChange={(event) => set({ grade: event.target.value })}>
              <option value="">Choisir…</option>
              {Array.from({ length: 10 }, (_, i) => 10 - i).map((grade) => (
                <option key={grade} value={grade}>{grade}/10</option>
              ))}
            </select>
          ),
        }]
      : []),
    ...fields.filter((field) => !CHIP_KEYS.includes(field.key)).map((field) => ({ name: field.key, value: option(field.key), content: picker(field.key, { group: field.group }, isMultiple(field.group)) })),
    ...customLists.map((list) => ({ name: list.name, value: option(list.name), content: picker(list.name, { listId: list.id }, list.multiple) })),
    ...(includedList
      ? [{ name: "Fourni avec", value: template.included.join(", "), content: <ChoicePicker multiple listId={includedList.id} label="Fourni avec" value={template.included} onChange={(included) => set({ included })} /> }]
      : []),
    {
      name: "Garantie",
      value: template.warrantyMonths ? `${template.warrantyMonths} mois` : "",
      content: <input aria-label="Garantie en mois" className="input" inputMode="numeric" value={template.warrantyMonths} onChange={(event) => set({ warrantyMonths: digits(event.target.value).slice(0, 2) })} />,
    },
    { name: "Cadeaux", value: template.gifts.length ? `${template.gifts.length} offert${template.gifts.length > 1 ? "s" : ""}` : "", content: <GiftEditor variant={template} giftOptions={giftOptions} onChange={(gifts) => set({ gifts })} /> },
    { name: "Origine", value: template.origin, content: <ChoicePicker group="origin" label="Origine" value={template.origin} onChange={(origin) => set({ origin })} /> },
    ...(refurbished
      ? [{ name: "Texte client", value: template.details, content: <textarea aria-label="Texte pour le client" className="input" rows={3} maxLength={200} value={template.details} onChange={(event) => set({ details: event.target.value })} /> }]
      : []),
  ];

  // L'état : trois tuiles, chacune sa couleur, la même que sur le schéma.
  const parts = template.replacedParts.map((part) => `${part}${template.partOrigins[part] ? ` (${template.partOrigins[part] === "origine" ? "d'origine" : "compatible"})` : " (à préciser)"}`);
  const states = [
    { name: "Pièces changées", tone: "part", none: "Aucune", value: parts.join(", "), content: (
      <div className="min-h-[22rem] space-y-4">
        <ChoicePicker multiple dropdown inline group="replaced_part" label="Pièces changées" value={template.replacedParts} onChange={(values) => setTemplate((current) => withReplacedParts(current, values))} />
        {template.replacedParts.length > 0 ? <PartOriginPicker variant={template} onChange={(partOrigins) => set({ partOrigins })} /> : null}
        <MarkPlacer variant={template} kind={kind} onChange={setTemplate} />
      </div>
    ) },
    { name: "Défauts visibles", tone: "defect", none: "Aucun", value: template.defects.join(", "), content: (
      <div className="min-h-[22rem] space-y-4">
        <ChoicePicker multiple dropdown inline group="defect" label="Défauts visibles" value={template.defects} onChange={(values) => setTemplate((current) => withDefects(current, values))} />
        <MarkPlacer variant={template} kind={kind} onChange={setTemplate} />
      </div>
    ) },
    { name: "Limites", tone: "limit", none: "Aucune", value: template.limitations.join(", "), content: (
      <div className="min-h-[22rem]">
        <ChoicePicker multiple dropdown inline group="limitation" label="Limites" value={template.limitations} onChange={(limitations) => set({ limitations })} />
      </div>
    ) },
  ];

  const chips = (key: string, group: ChoiceGroup) => {
    const labels = (choices?.[group] ?? []).map((choice) => choice.label);
    const shown = option(key) && !labels.includes(option(key)) ? [...labels, option(key)] : labels;
    // Une longue liste (processeurs) reste dans sa fenêtre.
    if (shown.length > 9) {
      return <div className="lot-tiles"><Tile name={key} value={option(key)} onClick={() => setAsked(key)} /></div>;
    }
    return (
      <div className="lot-line" role="group" aria-label={key}>
        {shown.map((value) => (
          <button key={value} type="button" className="chip" aria-pressed={option(key) === value} onClick={() => setOption(key, option(key) === value ? "" : value)}>
            {value}
          </button>
        ))}
        <button type="button" className="chip" aria-label={`Une autre valeur : ${key}`} onClick={() => setAsked(key)}>+</button>
      </div>
    );
  };

  const windows = [...extras, ...states, ...chipFields.map((field) => ({ name: field.key, content: picker(field.key, { group: field.group }, isMultiple(field.group)) })), ...(hasColor ? [{ name: "Autre couleur", content: (
    <div className="min-h-[22rem]">
      <ChoicePicker multiple dropdown inline group="color" label="Autre couleur" value={extra} onChange={setExtra} />
    </div>
  ) }] : [])];
  const opened = windows.find((item) => item.name === asked);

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
        <div role="group" aria-label="État" className="segmented">
          {(["new", "refurbished"] as const).map((value) => (
            <button key={value} type="button" aria-pressed={template.condition === value} onClick={() => setTemplate((current) => withCondition(current, kind, value))}>
              <ConditionDot condition={value} />
              {CONDITION_LABELS[value]}
            </button>
          ))}
        </div>
      </WindowHead>
      <WindowBody>
        <div className="lot">
          <div>
            <div className="lot-top">
              <span className="label mb-0">{hasColor ? "Couleurs et nombre" : "Nombre"}</span>
              {hasColor ? <button type="button" className="lot-add" onClick={() => setAsked("Autre couleur")}>+ Autre couleur</button> : null}
            </div>
            <ul className="lot-shelf">
              {colors.map((name) => (
                <li key={name || "quantite"} className="lot-color" data-on={colorCount(name) > 0 || undefined}>
                  {name ? (
                    <span className="lot-photo">
                      {colorPhotos[name] ? <ProductImage offline src={colorPhotos[name]} alt="" sizes="96px" /> : <span className="lot-swatch" style={{ background: swatchOf(name, palette) ?? "transparent" }} />}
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

            <div className="lot-rows">
              {chipFields.map((field) => (
                <Row key={field.key} label={field.key}>{chips(field.key, field.group)}</Row>
              ))}
              {refurbished ? (
                <>
                  <Row label="Batterie">
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                      <BatteryField variant={template} idOf={id} set={set} bare />
                      <div className="flex items-center gap-2">
                        <span className="label mb-0">Boîte</span>
                        <div role="group" aria-label="Boîte d'origine" className="segmented">
                          {([true, false] as const).map((withBox) => (
                            <button key={String(withBox)} type="button" aria-pressed={template.withBox === withBox} onClick={() => set({ withBox })}>
                              {withBox ? "Avec" : "Sans"}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </Row>
                  <Row label="État">
                    <div className="lot-tiles">
                      {states.map((item) => (
                        <Tile key={item.name} name={item.name} tone={item.tone} value={item.value} empty={item.none} onClick={() => setAsked(item.name)} />
                      ))}
                    </div>
                  </Row>
                </>
              ) : null}
              <Row label="Prix">
                <div className="lot-prices">
                  <label className="lot-money">
                    Vente TTC
                    <input inputMode="numeric" value={template.price} onChange={(event) => set({ price: digits(event.target.value) })} />
                    DA
                  </label>
                  <div className="lot-money">
                    <label htmlFor={id("purchase")}>Achat</label>
                    <CostInput id={id("purchase")} revealKey="lot" value={template.purchasePrice} onChange={(purchasePrice) => set({ purchasePrice })} />
                  </div>
                </div>
              </Row>
              <Row label="Facultatif">
                <div className="lot-tiles">
                  {extras.map((item) => (
                    <Tile key={item.name} name={item.name} value={item.value} onClick={() => setAsked(item.name)} />
                  ))}
                </div>
              </Row>
            </div>
          </div>

          <aside className="lot-receipt">
            <h3>Sera créé</h3>
            <p className="text-sm text-ink-muted">{facts.join(", ")}</p>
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
          </aside>
        </div>
      </WindowBody>
      {opened ? (
        <EditDialog open title={opened.name} size="md" done="Terminé" onClose={() => setAsked(null)}>
          {opened.content}
        </EditDialog>
      ) : null}
    </Window>
  );
}

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="lot-row">
    <span className="label">{label}</span>
    <div className="min-w-0">{children}</div>
  </div>
);

// Une tuile : son nom, ce qui est rempli, et au toucher sa petite fenêtre.
export function Tile({ name, value, empty = "+ Ajouter", tone, onClick }: { name: string; value: string; empty?: string; tone?: string; onClick: () => void }) {
  return (
    <button type="button" className="lot-tile" data-empty={value ? undefined : true} aria-haspopup="dialog" onClick={onClick}>
      <small data-tone={tone}>{name}</small>
      <span>{value || empty}</span>
    </button>
  );
}
