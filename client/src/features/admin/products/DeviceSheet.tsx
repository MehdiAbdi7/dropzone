"use client";

import OriginSplitEditor from "./OriginSplitEditor";
import { splitLabel } from "./originSplit";
import { type PickedUsage, pickedUsages, runsFromTiers, USAGE_TIERS, usageShort, usageSlug, usagesValue, variantUsage } from "@/features/shop/usage";
import { UsageIcon } from "@/features/shop/usageIcons";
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
import UsageChooser from "./UsageChooser";
import { type VariantDraft, withDefects, withReplacedParts } from "./productDraft";

// La feuille d'un appareil, la même à l'ajout (LotCreator) et à la modification (DeviceEditor) : à gauche le produit
// (couleur, stock, prix, boutique), à droite des cartes titrées (27/12). Ce qui diffère (les couleurs comptées, les
// références déjà en stock) est passé en propriétés.

// Les caractéristiques montrées en premier. La carte graphique en fait partie : pour un PC, ce n'est pas un détail (27/12).
const MAIN_KEYS = ["Processeur", "RAM", "Stockage", "Carte graphique"];

export type SheetItem = { name: string; value: string; empty?: string; content: ReactNode };

type Props = {
  usage?: string;
  // Ajouter ou retirer un usage du PC sans quitter la variante (29/12) : l'usage appartient au modèle, toutes ses versions le partagent.
  onUses?: (next: PickedUsage[]) => void;
  // Le nombre d'appareils à partager entre les pays, quand ce n'est pas le stock de la variante (ajout au stock).
  originMax?: number;
  kind: ProductKind;
  variant: VariantDraft;
  update: (change: (current: VariantDraft) => VariantDraft) => void;
  giftOptions: GiftOption[];
  // La clé qui débloque le prix d'achat avec le code.
  revealKey: string;
  // En consultation : on lit, on ne change rien.
  locked?: boolean;
  // En haut de la colonne produit : `open` ouvre une des fenêtres par son nom.
  top: (open: (name: string) => void) => ReactNode;
  // Sous le prix (la marge).
  underPrice?: ReactNode;
  // Des tuiles d'identification en plus, et des fenêtres sans tuile (ouvertes par `top`).
  more?: SheetItem[];
  windows?: SheetItem[];
  bottom?: ReactNode;
  aside: ReactNode;
};

export default function DeviceSheet({ originMax, usage, onUses, kind, variant, update, giftOptions, revealKey, locked = false, top, underPrice, more = [], windows: extraWindows = [], bottom, aside }: Props) {
  // La petite fenêtre ouverte : le nom de la tuile touchée.
  const [asked, setAsked] = useState<string | null>(null);
  const { data: choices } = useChoicesQuery();

  const set = (patch: Partial<VariantDraft>) => update((current) => ({ ...current, ...patch }));
  const id = (name: string) => `${revealKey}-${name}`;
  const refurbished = variant.condition === "refurbished";
  const fields = OPTION_FIELDS[kind].filter((field) => field.group !== "color");
  const mainFields = fields.filter((field) => MAIN_KEYS.includes(field.key));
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
      <ChoicePicker {...source} label={key} inline={key === "RAM"} value={option(key)} onChange={(value) => setOption(key, value)} />
    );
  // Les tuiles, rangées par sujet : chaque ligne de la fiche a son titre (27/12, demande de Mehdi).
  const specs: SheetItem[] = [
    ...mainFields.map((field) => ({ name: field.key, value: option(field.key), empty: "+ Choisir", content: picker(field.key, { group: field.group }, isMultiple(field.group)) })),
    ...fields.filter((field) => !MAIN_KEYS.includes(field.key)).map((field) => ({ name: field.key, value: option(field.key), content: picker(field.key, { group: field.group }, isMultiple(field.group)) })),
    ...customLists.map((list) => ({ name: list.name, value: option(list.name), content: picker(list.name, { listId: list.id }, list.multiple) })),
  ];
  // Un PC : ce que cette version fait tourner. Le texte de sa gamme est déjà écrit ; on ne garde que ce qu'on a changé.
  // Sa gamme dans chaque usage du PC : deux configurations d'un même modèle n'ont pas forcément la même.
  const mine = variantUsage(usage, variant.usage);
  const uses = pickedUsages(mine);
  const tiers: SheetItem[] = kind === "laptop" && (onUses || uses.length > 0)
    ? [{ name: "Usage et gamme", value: uses.map(({ label, tier }) => [usageShort(label), USAGE_TIERS.find((one) => one.slug === tier)?.short.toLowerCase()].filter(Boolean).join(" : ")).join(", "), empty: "+ Choisir", content: (
        <div className="space-y-3">
          {onUses ? (
            <>
              <p className="text-xs text-ink-muted">Les usages valent pour toutes les versions de ce PC. La gamme, pour cette configuration.</p>
              <UsageChooser value={pickedUsages(usage)} onChange={onUses} />
            </>
          ) : null}
          {uses.map(({ label, tier }) => (
            <div key={label} role="group" aria-label={`Gamme : ${label}`}>
              <p className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
                <span aria-hidden="true" className="text-blue-ink">
                  <UsageIcon slug={usageSlug(label)} size={18} />
                </span>
                {label}
              </p>
              <div className="segmented">
                {USAGE_TIERS.map((one) => (
                  <button key={one.slug} type="button" aria-pressed={tier === one.slug} onClick={() => set({ usage: usagesValue(uses.map((use) => (use.label === label ? { label, tier: tier === one.slug ? null : one.slug } : use))) })}>
                    {one.short}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) }]
    : [];
  specs.push(...tiers);
  const fromTiers = runsFromTiers(mine, choices?.values.usage ?? []);
  const runs: SheetItem[] = kind === "laptop"
    ? [{ name: "Fait tourner", value: variant.runs ? "Écrit" : fromTiers ? "Gamme" : "", content: (
        <div className="space-y-2">
          <textarea aria-label="Ce que cette version fait tourner" className="input" rows={6} maxLength={800} value={variant.runs || fromTiers} onChange={(event) => set({ runs: event.target.value === fromTiers ? "" : event.target.value })} />
          <p className="text-xs text-ink-muted">{fromTiers ? "Texte de la gamme de cette configuration : changez-le si cette version fait mieux ou moins bien." : "Choisissez d’abord l’usage du PC puis la gamme de cette configuration, ou écrivez le texte ici."}</p>
        </div>
      ) }]
    : [];
  specs.push(...runs);
  const grade: SheetItem[] = refurbished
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
      : [];
  const battery = variant.batteryHealth ? `${variant.batteryHealth}${variant.batteryHealthMax ? ` à ${variant.batteryHealthMax}` : ""} %` : "";
  const wear: SheetItem[] = refurbished
    ? [
        { name: "Batterie", value: battery, content: <BatteryField variant={variant} idOf={id} set={set} bare /> },
        {
          name: "Boîte",
          value: variant.withBox === null ? "" : variant.withBox ? "Avec" : "Sans",
          empty: "+ Choisir",
          content: (
            <div role="group" aria-label="Boîte d'origine" className="segmented">
              {([true, false] as const).map((withBox) => (
                <button key={String(withBox)} type="button" aria-pressed={variant.withBox === withBox} onClick={() => set({ withBox })}>
                  {withBox ? "Avec" : "Sans"}
                </button>
              ))}
            </div>
          ),
        },
      ]
    : [];
  const details: SheetItem[] = refurbished
    ? [{ name: "Texte client", value: variant.details ? "Rédigé" : "", content: <textarea aria-label="Texte pour le client" className="input" rows={3} maxLength={200} value={variant.details} onChange={(event) => set({ details: event.target.value })} /> }]
    : [];
  const offers: SheetItem[] = [
    {
      name: "Garantie",
      value: variant.warrantyMonths ? `${variant.warrantyMonths} mois` : "",
      content: <input aria-label="Garantie en mois" className="input" inputMode="numeric" value={variant.warrantyMonths} onChange={(event) => set({ warrantyMonths: digits(event.target.value).slice(0, 2) })} />,
    },
    { name: "Cadeaux", value: variant.gifts.length ? `${variant.gifts.length} offert${variant.gifts.length > 1 ? "s" : ""}` : "", content: <GiftEditor variant={variant} giftOptions={giftOptions} onChange={(gifts) => set({ gifts })} /> },
    ...(includedList
      ? [{ name: "Fourni avec", value: variant.included.join(", "), content: <ChoicePicker multiple listId={includedList.id} label="Fourni avec" value={variant.included} onChange={(included) => set({ included })} /> }]
      : []),
  ];
  const identity: SheetItem[] = [
    { name: "Origine", value: variant.origins.length > 1 ? splitLabel(variant.origins) : variant.origin, content: <OriginSplitEditor variant={variant} max={originMax ?? (Number(variant.stock) || 0)} onChange={set} /> },
    ...more,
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

  const windows = [...specs, ...wear, ...grade, ...states, ...details, ...offers, ...identity, ...extraWindows];
  const tiles = (items: SheetItem[]) =>
    items.map((item) => <Tile key={item.name} name={item.name} value={item.value} empty={item.empty} onClick={() => setAsked(item.name)} />);
  const opened = windows.find((item) => item.name === asked);

  return (
    <>
      <div className="lot-sheet">
        <div className="lot-side">
          {top(setAsked)}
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
          <div className="lot-site">{aside}</div>
        </div>
        <div className="lot-cards">
          {/* Un bouton par information, qui ouvre sa fenêtre : des rangées de puces chargeaient l'écran. */}
          {specs.length > 0 ? (
            <Card title="Caractéristiques">
              <div className="lot-tiles">{tiles(specs)}</div>
            </Card>
          ) : null}
          {refurbished ? (
            <Card title="État">
              <div className="lot-tiles">
                {tiles([...wear, ...grade])}
                {states.map((item) => (
                  <Tile key={item.name} name={item.name} tone={item.tone} value={item.value} empty={item.none} onClick={() => setAsked(item.name)} />
                ))}
                {tiles(details)}
              </div>
            </Card>
          ) : null}
          <Card title="Garantie et offres">
            <div className="lot-tiles">{tiles(offers)}</div>
          </Card>
          <Card title="Identification">
            <div className="lot-tiles">{tiles(identity)}</div>
            {bottom}
          </Card>
        </div>
      </div>
      {opened ? (
        <EditDialog open title={opened.name} size="md" done="Terminé" locked={locked} onClose={() => setAsked(null)}>
          {opened.content}
        </EditDialog>
      ) : null}
    </>
  );
}

const Card = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="lot-card">
    <h3>{title}</h3>
    {children}
  </section>
);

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
