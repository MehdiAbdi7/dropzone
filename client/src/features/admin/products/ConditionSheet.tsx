"use client";

import { Fragment, useState, type ReactNode } from "react";
import Field from "@/components/ui/Field";
import { FAMILIES } from "@/config/catalog";
import type { ProductKind } from "@/types/api";
import BatteryField from "./BatteryField";
import ChoicePicker from "./ChoicePicker";
import EditDialog from "./EditDialog";
import { SectionHeading } from "./FormParts";
import MarkPlacer from "./MarkPlacer";
import { type PartOrigin, type VariantDraft, withDefects, withReplacedParts } from "./productDraft";

const ORIGIN_LABELS: Record<PartOrigin, string> = { origine: "D'origine", compatible: "Compatible" };

// Pour chaque pièce changée : d'origine ou compatible. Rien n'est choisi au départ ; le
// formulaire refuse l'envoi tant qu'une pièce n'a pas son choix.
export function PartOriginPicker({
  variant,
  onChange,
}: {
  variant: VariantDraft;
  onChange: (partOrigins: VariantDraft["partOrigins"]) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="label">Origine des pièces changées</legend>
      {variant.replacedParts.map((part) => (
        // « D'origine » et « Compatible » sont toujours sur la MÊME ligne (règle du back-office : un choix court ne passe
        // jamais à la ligne). Sur téléphone, le nom de la pièce est au-dessus et les deux puces se partagent la largeur ; dès
        // sm, tout tient sur une ligne, le nom à gauche.
        <div key={part} role="group" aria-label={part} className="flex flex-col gap-1.5 text-sm sm:flex-row sm:items-center sm:gap-2">
          <span className="font-semibold sm:min-w-0 sm:flex-1 sm:truncate">{part}</span>
          <div className="segmented sm:shrink-0">
            {(["origine", "compatible"] as const).map((origin) => (
              <button
                key={origin}
                type="button"
                aria-pressed={variant.partOrigins[part] === origin}
                onClick={() => onChange({ ...variant.partOrigins, [part]: origin })}
              >
                {ORIGIN_LABELS[origin]}
              </button>
            ))}
          </div>
        </div>
      ))}
    </fieldset>
  );
}

const FAMILY_TONES = { limitations: "text-red", replacedParts: "text-blue-ink", defects: "text-amber" } as const;

// Une famille de la fiche (limitations, pièces changées, défauts) : un bouton qui ouvre une fenêtre avec la même recherche
// à liste déroulante et le même ajout au clavier pour les trois (01/12, demande du patron). Le bouton résume ce qui est choisi.
function FamilyField({
  field,
  group,
  label,
  values,
  onChange,
  summary,
  incomplete = false,
  children,
}: {
  field: keyof typeof FAMILY_TONES;
  group: "limitation" | "replaced_part" | "defect";
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  // Ce que le bouton résume, si ce n'est pas la liste des valeurs (pièces : « Écran (d'origine) »).
  summary?: string;
  // Il reste quelque chose à choisir dans la fenêtre : le résumé passe en rouge.
  incomplete?: boolean;
  // Sous la recherche, dans la même fenêtre (l'origine de chaque pièce changée).
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-4">
      <div className="min-w-[9rem] flex-1">
        <p className={`font-semibold ${FAMILY_TONES[field]}`}>{label}</p>
        <p className={`mt-0.5 break-words text-sm ${incomplete ? "font-semibold text-red" : "text-ink-muted"}`}>
          {values.length > 0 ? (summary ?? values.join(", ")) : "Aucune"}
        </p>
      </div>
      <button type="button" className="btn btn-secondary btn-small" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {values.length > 0 ? `Modifier (${values.length})` : "Choisir ou ajouter"}
      </button>
      <EditDialog done="Terminé" open={open} title={label} size="md" onClose={() => setOpen(false)}>
        {/* Une hauteur réservée (15/12) : sans elle, la fenêtre grandissait à l'ouverture de la liste et remontait sous le
            doigt, qui choisissait alors une valeur sans le vouloir. */}
        <div className="min-h-[28rem] space-y-4">
          <ChoicePicker multiple dropdown inline group={group} label={label} value={values} onChange={onChange} />
          {children}
        </div>
      </EditDialog>
    </div>
  );
}

// La fiche d'état d'une affaire : note, batterie, pièces changées, défauts, limitations,
// boîte d'origine et détails pour le client.
export default function ConditionSheet({
  variant,
  kind,
  number,
  idOf,
  set,
  onChange,
  range = false,
}: {
  variant: VariantDraft;
  // La fiche d'une variante peut donner une batterie « entre deux » (un lot) ; la reprise d'un appareil, non.
  range?: boolean;
  // La sorte de l'appareil (27/11) : elle donne le dessin sur lequel placer à la main une pièce ou un défaut ajouté hors des
  // listes. Sans elle (la reprise d'un appareil, dont la fiche n'enregistre pas ces points), on ne propose pas le dessin.
  kind?: ProductKind;
  // Le numéro de la section dans une page numérotée (« 04 » dans la reprise). Sans numéro (onglet État d'une variante),
  // la fiche n'a ni titre ni fond : l'onglet porte déjà son nom.
  number?: string;
  // L'identifiant d'un champ, unique à cette variante (pour les <label htmlFor>).
  idOf: (name: string) => string;
  set: (patch: Partial<VariantDraft>) => void;
  onChange: (variant: VariantDraft) => void;
}) {
  return (
    <section className={number ? "space-y-5 bg-red-soft/50 p-4 sm:p-5" : "space-y-5"}>
      {number ? (
        <SectionHeading
          number={number}
          title="Fiche d’état de l’occasion"
          description="Détaille l'état réel et le contenu de l'appareil."
        />
      ) : null}
      <div className="grid gap-4 rounded-lg border border-line bg-surface p-4 sm:grid-cols-2">
        <Field id={idOf("grade")} label="Note d'état (sur 10, facultatif)">
          <select id={idOf("grade")} className="input" value={variant.grade} onChange={(event) => set({ grade: event.target.value })}>
            <option value="">Choisir…</option>
            {Array.from({ length: 10 }, (_, i) => 10 - i).map((grade) => (
              <option key={grade} value={grade}>
                {grade}/10
              </option>
            ))}
          </select>
        </Field>
        {range ? (
          <BatteryField variant={variant} idOf={idOf} set={set} />
        ) : (
        <Field id={idOf("battery")} label="Santé de la batterie (%, facultatif)">
          <input
            id={idOf("battery")}
            className="input"
            inputMode="numeric"
            value={variant.batteryHealth}
            onChange={(event) => set({ batteryHealth: event.target.value.replace(/\D/g, "").slice(0, 3) })}
          />
        </Field>
        )}
      </div>
      {FAMILIES.map((family) => (
        <Fragment key={family.field}>
          <FamilyField
            field={family.field}
            group={family.group}
            label={family.label}
            values={variant[family.field]}
            onChange={(values) =>
              family.field === "replacedParts"
                ? onChange(withReplacedParts(variant, values))
                : family.field === "defects"
                  ? onChange(withDefects(variant, values))
                  : set({ [family.field]: values })
            }
            {...(family.field === "replacedParts"
              ? {
                  // L'origine de chaque pièce se choisit DANS la fenêtre des pièces remplacées (01/12) ; le bouton la résume,
                  // en rouge tant qu'une pièce n'a pas son choix (le formulaire refuse l'envoi dans ce cas).
                  summary: variant.replacedParts
                    .map((part) => {
                      const origin = variant.partOrigins[part];
                      return `${part} (${origin ? ORIGIN_LABELS[origin].toLowerCase() : "origine à choisir"})`;
                    })
                    .join(", "),
                  incomplete: variant.replacedParts.some((part) => !variant.partOrigins[part]),
                }
              : {})}
          >
            {family.field === "replacedParts" && variant.replacedParts.length > 0 ? (
              <div className="rounded-lg border border-line bg-surface p-4">
                <PartOriginPicker variant={variant} onChange={(partOrigins) => set({ partOrigins })} />
              </div>
            ) : null}
          </FamilyField>
        </Fragment>
      ))}
      {kind ? <MarkPlacer variant={variant} kind={kind} onChange={onChange} /> : null}
      <fieldset className="space-y-2 rounded-lg border border-line bg-surface p-4">
        <legend className="label px-1">Boîte d&apos;origine</legend>
        {variant.withBox === null ? (
          <p role="note" className="rounded-lg border border-amber bg-amber-soft p-3 text-sm font-semibold">
            Boîte non précisée (annonce importée) : à corriger.
          </p>
        ) : null}
        <div className="segmented">
          {([true, false] as const).map((withBox) => (
            <button
              key={String(withBox)}
              type="button"
              aria-pressed={variant.withBox === withBox}
              onClick={() => set({ withBox })}
            >
              {withBox ? "Avec sa boîte" : "Sans boîte"}
            </button>
          ))}
        </div>
      </fieldset>
      <Field id={idOf("details")} label="Détails pour le client (facultatif)" hint={`${variant.details.length}/200 caractères`}>
        <textarea
          id={idOf("details")}
          className="input"
          rows={2}
          maxLength={200}
          placeholder="Comme neuf, vendu avec sa boîte d'origine"
          value={variant.details}
          onChange={(event) => set({ details: event.target.value })}
        />
      </Field>
    </section>
  );
}
