"use client";

import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import type { ChoiceGroup } from "@/config/catalog";
import { errorMessage } from "@/lib/errors";
import { useChoicesQuery, useCreateChoiceMutation } from "@/features/admin/api/choicesApi";
import { DEFAULT_HUE } from "../ColorHueChip";
import { exactChoice, matchChoices } from "./choiceSearch";
import { type DropdownPlacement, dropdownPlacement, spaceAround } from "./dropdownPlacement";

type Selector =
  | { group: ChoiceGroup; listId?: never }
  | { group?: never; listId: number };
type Props = Selector & {
  label: string;
  // En ligne (25/11) : le nom de la liste à gauche, ses valeurs à droite, sur ordinateur. Sans `row`, le nom est au-dessus.
  row?: boolean;
  // Les valeurs à proposer d'abord (les couleurs officielles du modèle) : en puces, les autres
  // se trouvent par la recherche.
  only?: string[];
  // Toujours la recherche avec sa liste déroulante, même pour une liste courte (01/12 : limitations, pièces et défauts
  // s'affichent pareil, alors que les limitations, peu nombreuses, restaient en puces).
  dropdown?: boolean;
  // La liste s'ouvre DANS la fenêtre, sous le champ, et la fait grandir (15/12) : flottante, elle n'avait que quelques
  // lignes de haut dans une fenêtre qui ne contient que ce champ. Elle se referme dès qu'une valeur est choisie.
  inline?: boolean;
} & (
  | { multiple?: false; value: string; onChange: (value: string) => void }
  | { multiple: true; value: string[]; onChange: (value: string[]) => void }
);

// Une liste courte reste en puces ; au-delà, la recherche (06/11 : les cartes graphiques
// s'affichaient toutes d'un coup et chargeaient la fenêtre).
const SHORT_LIST = 8;
// Les propositions affichées sous le champ.
const SUGGESTIONS = 8;
// Moins dans une fenêtre, où la liste prend de la place au lieu de flotter.
const WINDOW_SUGGESTIONS = 5;

// Une liste du formulaire produit : les valeurs de la table `choices`, et l'ajout d'une valeur
// qui manque (elle entre dans la liste pour les produits suivants, et se choisit tout de suite).
export default function ChoicePicker(props: Props) {
  const { group, listId, label, row = false, inline = false } = props;
  // Le cadre de la liste : en ligne, une grille « nom | valeurs » ; le <legend> reste pour les lecteurs d'écran et
  // le nom visible est un texte à part, aligné sur la première ligne de valeurs.
  const frame = row ? "gap-2 md:grid md:grid-cols-[9rem_minmax(0,1fr)] md:gap-x-4" : "space-y-2";
  const legend = (
    <>
      <legend className={row ? "sr-only" : "label"}>{label}</legend>
      {row ? (
        <span aria-hidden="true" className="label md:pt-1.5">
          {label}
        </span>
      ) : null}
    </>
  );
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const inputListId = useId();
  const { data: choices } = useChoicesQuery();
  const [createChoice, { isLoading, error, reset }] = useCreateChoiceMutation();
  const [draft, setDraft] = useState("");
  // Une nouvelle couleur arrive avec sa teinte (pastille de la boutique, lueur de l'affiche).
  const [hue, setHue] = useState(DEFAULT_HUE);
  const [listOpen, setListOpen] = useState(false);
  const [active, setActive] = useState(0);
  // Dans une fenêtre, la liste ne flotte jamais (27/12, capture de Mehdi) : le corps de la fenêtre coupe ce qui dépasse,
  // et une petite fenêtre n'a de place ni dessus ni dessous. Elle s'ouvre sous le champ et la fenêtre grandit.
  const [inWindow, setInWindow] = useState(false);
  const expands = inline || inWindow;
  const isColor = group === "color";

  const selected = props.multiple ? props.value : props.value ? [props.value] : [];
  const listKey = group ?? `list:${listId}`;
  const labels = (choices?.values[listKey] ?? choices?.[listKey] ?? []).map((choice) => choice.label);
  // Une valeur déjà sur la variante mais retirée de la liste reste visible.
  const all = [...labels, ...selected.filter((value) => !labels.includes(value))];
  const only = props.only ?? [];
  const condensed = props.dropdown || only.length > 0 || all.length > SHORT_LIST;

  function toggle(value: string) {
    if (props.multiple) {
      props.onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]);
    } else {
      props.onChange(props.value === value ? "" : value);
    }
  }

  // Choisir une valeur de la liste (sans la décocher si elle l'est déjà).
  function pick(value: string) {
    if (!selected.includes(value)) {
      toggle(value);
    }
    setDraft("");
    setActive(0);
    // Une seule valeur possible : la liste se referme ; plusieurs : elle reste pour la suivante.
    if (!props.multiple || inline) {
      setListOpen(false);
    }
    // Le champ perd aussi le curseur : le clavier du téléphone se range, et un toucher sur le champ rouvre la liste.
    if (inline) inputRef.current?.blur();
  }

  async function add() {
    const value = draft.trim();
    if (!value) {
      return;
    }
    const known = exactChoice(all, value);
    if (known) {
      pick(known);
      return;
    }
    try {
      if (group === "color") {
        await createChoice({ group, label: value, hex: hue }).unwrap();
      } else if (group) {
        await createChoice({ group, label: value }).unwrap();
      } else if (listId !== undefined) {
        await createChoice({ listId, label: value }).unwrap();
      } else {
        return;
      }
      setHue(DEFAULT_HUE);
      pick(value);
    } catch {
      // Le message s'affiche sous le champ.
    }
  }

  // Les propositions : sans ce qui est déjà choisi, ni les puces des couleurs du modèle.
  const pool = all.filter((value) => !selected.includes(value) && !only.includes(value));
  const suggestions = matchChoices(pool, draft, inline ? pool.length : inWindow ? WINDOW_SUGGESTIONS : SUGGESTIONS);
  const canAdd = draft.trim().length > 0 && !exactChoice(all, draft);
  // Les lignes de la liste, dans l'ordre des flèches : les valeurs, puis « Ajouter ».
  const rows = [...suggestions, ...(canAdd ? [null] : [])];
  const showList = listOpen && rows.length > 0;

  // De quel côté s'ouvre la liste : mesuré à l'ouverture, quand le nombre de lignes change et quand la fenêtre est
  // redimensionnée, avant l'affichage pour ne pas voir la liste sauter.
  const fieldRef = useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = useState<DropdownPlacement>({ direction: "down", maxHeight: 288 });
  useLayoutEffect(() => {
    if (!showList || !fieldRef.current) return;
    const field = fieldRef.current;
    // Sous le champ : la fenêtre défile au besoin pour montrer la liste qui vient de s'ouvrir.
    if (expands) {
      field.scrollIntoView({ block: "nearest" });
      return;
    }
    const measure = () => setPlacement(dropdownPlacement(spaceAround(field)));
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [expands, showList, rows.length]);

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setListOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((current) => (rows.length === 0 ? 0 : (current + step + rows.length) % rows.length));
    } else if (event.key === "Enter") {
      // Un vrai <form> imbriqué est interdit en HTML : Entrée ne doit pas envoyer la fiche.
      event.preventDefault();
      const row = showList ? rows[Math.min(active, rows.length - 1)] : undefined;
      if (row) {
        pick(row);
      } else {
        add();
      }
    } else if (event.key === "Escape" && listOpen) {
      // La fenêtre du formulaire se fermerait aussi : seule la liste se ferme.
      event.preventDefault();
      event.stopPropagation();
      setListOpen(false);
    }
  }

  const hueField = isColor ? (
    <label className="flex shrink-0 items-center">
      <input
        type="color"
        aria-label="Teinte de la nouvelle couleur"
        className="size-9 cursor-pointer rounded-lg"
        value={hue}
        onChange={(event) => setHue(event.target.value)}
      />
    </label>
  ) : null;

  if (!condensed) {
    // Liste courte : toutes les valeurs en puces, et un champ pour en ajouter une.
    return (
      <fieldset className={frame}>
        {legend}
        <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap gap-2">
          {all.map((value) => (
            <button key={value} type="button" className="chip" aria-pressed={selected.includes(value)} onClick={() => toggle(value)}>
              {value}
            </button>
          ))}
        </div>
        <div className="flex max-w-sm gap-2">
          {hueField}
          <label htmlFor={inputId} className="sr-only">
            Ajouter à « {label} »
          </label>
          <input
            id={inputId}
            className="input min-h-9 py-1 text-sm"
            placeholder="Ajouter une valeur…"
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              reset();
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                add();
              }
            }}
          />
          <button type="button" className="btn btn-secondary btn-small" onClick={add} disabled={isLoading || !draft.trim()}>
            Ajouter
          </button>
        </div>
        {error ? <p className="field-error">{errorMessage(error)}</p> : null}
        </div>
      </fieldset>
    );
  }

  return (
    <fieldset className={frame}>
      {legend}
      <div className="min-w-0 space-y-2">

      {/* Les couleurs du modèle en puces (peu nombreuses), puis ce qui est choisi. */}
      {only.length > 0 || selected.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {only.map((value) => (
            <button key={value} type="button" className="chip" aria-pressed={selected.includes(value)} onClick={() => toggle(value)}>
              {value}
            </button>
          ))}
          {selected
            .filter((value) => !only.includes(value))
            .map((value) => (
              <button
                key={value}
                type="button"
                className="chip"
                aria-pressed="true"
                aria-label={`Retirer ${value}`}
                onClick={() => toggle(value)}
              >
                {value} <span aria-hidden="true">×</span>
              </button>
            ))}
        </div>
      ) : null}

      <div ref={fieldRef} className={inline ? "" : "relative max-w-sm"}>
        <div className="flex gap-2">
          {hueField}
          <label htmlFor={inputId} className="sr-only">
            Rechercher ou ajouter dans « {label} »
          </label>
          <input
            ref={inputRef}
            id={inputId}
            role="combobox"
            aria-expanded={showList}
            aria-controls={inputListId}
            aria-autocomplete="list"
            aria-activedescendant={showList ? `${inputListId}-${Math.min(active, rows.length - 1)}` : undefined}
            autoComplete="off"
            className="input min-h-9 py-1 text-sm"
            placeholder={`Rechercher ou ajouter (${all.length} valeurs)…`}
            value={draft}
            onFocus={(event) => {
              setInWindow(event.currentTarget.closest("dialog") !== null);
              setListOpen(true);
            }}
            onBlur={() => setListOpen(false)}
            onChange={(event) => {
              setDraft(event.target.value);
              setActive(0);
              setListOpen(true);
              reset();
            }}
            onKeyDown={onKeyDown}
          />
        </div>
        {showList ? (
          <ul
            id={inputListId}
            role="listbox"
            aria-label={label}
            // Ouverte vers le haut quand il n'y a pas la place dessous (champ tout en bas de la fenêtre), et jamais plus
            // haute que la place disponible : elle défile au lieu d'être coupée par le cadre de la fenêtre.
            style={expands ? undefined : { maxHeight: placement.maxHeight }}
            className={`overflow-y-auto rounded-xl border border-line bg-surface p-1 ${
              expands ? "mt-2 max-h-[min(22rem,40dvh)]" : `absolute inset-x-0 z-20 shadow-[var(--shadow)] ${placement.direction === "up" ? "bottom-full mb-1" : "top-full mt-1"}`
            }`}
          >
            {rows.map((row, index) => (
              <li
                key={row ?? "__add"}
                id={`${inputListId}-${index}`}
                role="option"
                aria-selected={index === Math.min(active, rows.length - 1)}
                // mousedown avant le blur du champ : sans ça, la liste disparaît avant le clic.
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActive(index)}
                onClick={() => (row ? pick(row) : add())}
                className={`cursor-pointer rounded-lg px-3 py-2 text-sm aria-selected:bg-surface-2 ${row ? "" : "font-semibold text-blue-ink"}`}
              >
                {row ?? (isLoading ? "Ajout…" : `Ajouter « ${draft.trim()} »`)}
              </li>
            ))}
            {!draft.trim() && pool.length > suggestions.length ? (
              <li role="presentation" className="px-3 py-1.5 text-xs text-ink-muted">
                {pool.length - suggestions.length} autres : tapez pour les trouver.
              </li>
            ) : null}
          </ul>
        ) : null}
      </div>
      {error ? <p className="field-error">{errorMessage(error)}</p> : null}
      </div>
    </fieldset>
  );
}
