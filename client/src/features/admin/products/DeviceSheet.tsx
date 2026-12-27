"use client";

import { useState, type ReactNode } from "react";
import { INCLUDED_PREFIX, OPTION_FIELDS, type ChoiceGroup } from "@/config/catalog";
import { useChoicesQuery } from "@/features/admin/api/choicesApi";
import type { GiftOption } from "@/features/admin/api/productsApi";
import { CostInput } from "@/features/admin/costs/CostGuard";
import type { ProductKind } from "@/types/api";
import BatteryField from "./BatteryField";
import ChoicePicker from "./ChoicePicker";
import { PartOriginPicker } from "./ConditionSheet";
import EditDialog from "./EditDialog";
import GiftEditor from "./GiftEditor";
import MarkPlacer from "./MarkPlacer";
import { type VariantDraft, withDefects, withReplacedParts } from "./productDraft";

// La feuille d'un appareil, la même à l'ajout (LotCreator) et à la modification (DeviceEditor) : à gauche les lignes à
// remplir, à droite ce qui va avec. Ce qui diffère (les couleurs comptées, les références déjà en stock) est passé en
// propriétés.

// Les choix montrés d'office, en puces ; les autres sont des tuiles « Facultatif ». La carte graphique en fait partie :
// pour un PC, ce n'est pas un détail (27/12).
const CHIP_KEYS = ["Processeur", "RAM", "Stockage", "Carte graphique"];

const LONG_NAMES = ["Processeur", "Carte graphique"];

export type SheetItem = { name: string; value: string; empty?: string; content: ReactNode };

type Props = {
  kind: ProductKind;
  variant: VariantDraft;
  update: (change: (current: VariantDraft) => VariantDraft) => void;
  giftOptions: GiftOption[];
  // La clé qui débloque le prix d'achat avec le code.
  revealKey: string;
  // En consultation : on lit, on ne change rien.
  locked?: boolean;
  // Au-dessus des lignes : `open` ouvre une des fenêtres par son nom.
  top: (open: (name: string) => void) => ReactNode;
  // Sous la ligne Prix (la marge).
  underPrice?: ReactNode;
  // Des tuiles « Facultatif » en plus, et des fenêtres sans tuile (ouvertes par `top`).
  more?: SheetItem[];
  windows?: SheetItem[];
  bottom?: ReactNode;
  aside: ReactNode;
};

export default function DeviceSheet({ kind, variant, update, giftOptions, revealKey, locked = false, top, underPrice, more = [], windows: extraWindows = [], bottom, aside }: Props) {
  // La petite fenêtre ouverte : le nom de la tuile touchée.
  const [asked, setAsked] = useState<string | null>(null);
  const { data: choices } = useChoicesQuery();

  const set = (patch: Partial<VariantDraft>) => update((current) => ({ ...current, ...patch }));
  const id = (name: string) => `${revealKey}-${name}`;
  const refurbished = variant.condition === "refurbished";
  const fields = OPTION_FIELDS[kind].filter((field) => field.group !== "color");
  const chipFields = fields.filter((field) => CHIP_KEYS.includes(field.key));
  const ownLists = choices?.lists.filter((list) => list.group === null && list.kinds.includes(kind)) ?? [];
  const customLists = ownLists.filter((list) => !list.name.startsWith(INCLUDED_PREFIX));
  const includedList = ownLists.find((list) => list.name.startsWith(INCLUDED_PREFIX));
  const option = (key: string) => variant.options[key] ?? "";
  const setOption = (key: string, value: string) => update((current) => ({ ...current, options: { ...current.options, [key]: value } }));
  const digits = (value: string) => value.replace(/\D/g, "");
  const isMultiple = (group: ChoiceGroup) => Boolean(choices?.lists.find((list) => list.group === group)?.multiple);

  // Les tuiles « Facultatif » : ce qu'elles montrent, et ce que leur petite fenêtre propose.
  const picker = (key: string, source: { group: ChoiceGroup } | { listId: number }, multiple: boolean) =>
    multiple ? (
      <ChoicePicker {...source} label={key} multiple value={option(key) ? option(key).split(" · ") : []} onChange={(values) => setOption(key, values.join(" · "))} />
    ) : (
      <ChoicePicker {...source} label={key} value={option(key)} onChange={(value) => setOption(key, value)} />
    );
  const extras: SheetItem[] = [
    ...(refurbished
      ? [{
          name: "Note d'état",
          value: variant.grade ? `${variant.grade}/10` : "",
          content: (
            <select aria-label="Note d'état sur 10" className="input" value={variant.grade} onChange={(event) => set({ grade: event.target.value })}>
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
      ? [{ name: "Fourni avec", value: variant.included.join(", "), content: <ChoicePicker multiple listId={includedList.id} label="Fourni avec" value={variant.included} onChange={(included) => set({ included })} /> }]
      : []),
    {
      name: "Garantie",
      value: variant.warrantyMonths ? `${variant.warrantyMonths} mois` : "",
      content: <input aria-label="Garantie en mois" className="input" inputMode="numeric" value={variant.warrantyMonths} onChange={(event) => set({ warrantyMonths: digits(event.target.value).slice(0, 2) })} />,
    },
    { name: "Cadeaux", value: variant.gifts.length ? `${variant.gifts.length} offert${variant.gifts.length > 1 ? "s" : ""}` : "", content: <GiftEditor variant={variant} giftOptions={giftOptions} onChange={(gifts) => set({ gifts })} /> },
    { name: "Origine", value: variant.origin, content: <ChoicePicker group="origin" label="Origine" value={variant.origin} onChange={(origin) => set({ origin })} /> },
    ...(refurbished
      ? [{ name: "Texte client", value: variant.details, content: <textarea aria-label="Texte pour le client" className="input" rows={3} maxLength={200} value={variant.details} onChange={(event) => set({ details: event.target.value })} /> }]
      : []),
  ];

  // L'état : trois tuiles, chacune sa couleur, la même que sur le schéma.
  const parts = variant.replacedParts.map((part) => `${part}${variant.partOrigins[part] ? ` (${variant.partOrigins[part] === "origine" ? "d'origine" : "compatible"})` : " (à préciser)"}`);
  const states = [
    { name: "Pièces changées", tone: "part", none: "Aucune", value: parts.join(", "), content: (
      <div className="min-h-[22rem] space-y-4">
        <ChoicePicker multiple dropdown inline group="replaced_part" label="Pièces changées" value={variant.replacedParts} onChange={(values) => update((current) => withReplacedParts(current, values))} />
        {variant.replacedParts.length > 0 ? <PartOriginPicker variant={variant} onChange={(partOrigins) => set({ partOrigins })} /> : null}
        <MarkPlacer variant={variant} kind={kind} onChange={(next) => update(() => next)} />
      </div>
    ) },
    { name: "Défauts visibles", tone: "defect", none: "Aucun", value: variant.defects.join(", "), content: (
      <div className="min-h-[22rem] space-y-4">
        <ChoicePicker multiple dropdown inline group="defect" label="Défauts visibles" value={variant.defects} onChange={(values) => update((current) => withDefects(current, values))} />
        <MarkPlacer variant={variant} kind={kind} onChange={(next) => update(() => next)} />
      </div>
    ) },
    { name: "Limites", tone: "limit", none: "Aucune", value: variant.limitations.join(", "), content: (
      <div className="min-h-[22rem]">
        <ChoicePicker multiple dropdown inline group="limitation" label="Limites" value={variant.limitations} onChange={(limitations) => set({ limitations })} />
      </div>
    ) },
  ];

  const chips = (key: string, group: ChoiceGroup) => {
    const labels = (choices?.[group] ?? []).map((choice) => choice.label);
    const shown = option(key) && !labels.includes(option(key)) ? [...labels, option(key)] : labels;
    // Une longue liste aux noms longs (processeurs, cartes graphiques) reste dans sa fenêtre. Stockage et RAM, des noms
    // courts, restent en puces : un toucher suffit.
    if (LONG_NAMES.includes(key) && shown.length > 6) {
      return (
        <button type="button" className="lot-pick" data-empty={option(key) ? undefined : true} aria-haspopup="dialog" aria-label={`${key} : ${option(key) || "choisir"}`} onClick={() => setAsked(key)}>
          <span>{option(key) || "+ Choisir"}</span>
          <span aria-hidden="true">›</span>
        </button>
      );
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

  const tiles = [...extras, ...more];
  const windows = [...tiles, ...states, ...chipFields.map((field) => ({ name: field.key, content: picker(field.key, { group: field.group }, isMultiple(field.group)) })), ...extraWindows];
  const opened = windows.find((item) => item.name === asked);

  return (
    <>
      <div className="lot">
        <div>
          {top(setAsked)}
          <div className="lot-rows">
              {chipFields.map((field) => (
                <Row key={field.key} label={field.key}><fieldset disabled={locked} className="min-w-0">{chips(field.key, field.group)}</fieldset></Row>
              ))}
              {refurbished ? (
                <>
                  <Row label="Batterie">
                    <fieldset disabled={locked} className="flex min-w-0 flex-col items-start gap-2 md:flex-row md:flex-wrap md:items-center md:gap-x-6">
                      <BatteryField variant={variant} idOf={id} set={set} bare />
                      <div className="flex items-center gap-2">
                        <span className="label mb-0">Boîte</span>
                        <div role="group" aria-label="Boîte d'origine" className="segmented">
                          {([true, false] as const).map((withBox) => (
                            <button key={String(withBox)} type="button" aria-pressed={variant.withBox === withBox} onClick={() => set({ withBox })}>
                              {withBox ? "Avec" : "Sans"}
                            </button>
                          ))}
                        </div>
                      </div>
                    </fieldset>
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
                <fieldset disabled={locked} className="lot-prices">
                  <label className="lot-money">
                    Vente TTC
                    <input inputMode="numeric" value={variant.price} onChange={(event) => set({ price: digits(event.target.value) })} />
                    DA
                  </label>
                  <div className="lot-money">
                    <label htmlFor={id("purchase")}>Achat</label>
                    <CostInput id={id("purchase")} revealKey={revealKey} value={variant.purchasePrice} onChange={(purchasePrice) => set({ purchasePrice })} />
                  </div>
                </fieldset>
                {underPrice}
              </Row>
              <Row label="Facultatif">
                <div className="lot-tiles">
                  {tiles.map((item) => (
                    <Tile key={item.name} name={item.name} value={item.value} empty={item.empty} onClick={() => setAsked(item.name)} />
                  ))}
                </div>
              </Row>
              {bottom}
          </div>
        </div>
        <aside className="lot-receipt">{aside}</aside>
      </div>
      {opened ? (
        <EditDialog open title={opened.name} size="md" done="Terminé" locked={locked} onClose={() => setAsked(null)}>
          {opened.content}
        </EditDialog>
      ) : null}
    </>
  );
}

export const Row = ({ label, children }: { label: string; children: ReactNode }) => (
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
