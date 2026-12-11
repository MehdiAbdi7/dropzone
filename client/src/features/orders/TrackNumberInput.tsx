"use client";

import { useRef } from "react";
import { DAILY_LENGTH, DAY_LENGTH, dayIsComplete, joinTrackNumber, splitTrackNumber } from "./trackNumber";

// Le champ du numéro de suivi (12/12) : « [JJMMAA] - [numéro du jour] ». Le tiret est écrit d'avance et ne s'efface pas ; au
// 6e chiffre du jour, le curseur passe seul à la case suivante, et « Retour » dans une case vide revient à la précédente.
// `prefix` (« R- » pour une réparation) est affiché devant, jamais saisi. `value` et `onChange` parlent « 061226-01 ».
export default function TrackNumberInput({
  id,
  value,
  onChange,
  prefix,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  prefix?: string;
}) {
  const restBox = useRef<HTMLInputElement>(null);
  const dayBox = useRef<HTMLInputElement>(null);
  const { day, rest } = splitTrackNumber(value);
  const cell = "input !rounded-none text-center tabular-nums";

  function typeDay(text: string) {
    const next = splitTrackNumber(text, rest);
    onChange(joinTrackNumber(next.day, next.rest));
    // Le 6e chiffre du jour vient d'être tapé : le curseur passe à la case suivante.
    if (dayIsComplete(next.day) && !dayIsComplete(day)) restBox.current?.focus();
  }

  function typeRest(text: string) {
    // Collé en entier (« R-061226-01 ») : les deux cases se remplissent.
    if (/[-\s]/.test(text) || text.replace(/\D/g, "").length > DAILY_LENGTH) {
      const next = splitTrackNumber(text);
      onChange(joinTrackNumber(next.day, next.rest));
      return;
    }
    onChange(joinTrackNumber(day, text.replace(/\D/g, "").slice(0, DAILY_LENGTH)));
  }

  return (
    <div className="flex" role="group" aria-label="Numéro">
      {prefix ? (
        <span aria-hidden="true" className="flex select-none items-center rounded-l-[var(--radius-field)] border border-r-0 border-line bg-surface-2 px-3 font-bold text-ink-muted">
          {prefix}
        </span>
      ) : null}
      <input
        ref={dayBox}
        id={id}
        className={`${cell} w-[7.5rem] ${prefix ? "" : "!rounded-l-[var(--radius-field)]"}`}
        required
        inputMode="numeric"
        autoComplete="off"
        aria-label="Jour du numéro (6 chiffres)"
        placeholder="061226"
        maxLength={14}
        value={day}
        onChange={(event) => typeDay(event.target.value)}
      />
      <span aria-hidden="true" className="flex select-none items-center border-y border-line bg-surface-2 px-2 font-bold text-ink-muted">
        -
      </span>
      <input
        ref={restBox}
        className={`${cell} min-w-0 flex-1 !rounded-r-[var(--radius-field)]`}
        required={day.length >= DAY_LENGTH}
        inputMode="numeric"
        autoComplete="off"
        aria-label="Numéro du jour (2 chiffres)"
        placeholder="01"
        maxLength={14}
        value={rest}
        onChange={(event) => typeRest(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Backspace" && rest === "") dayBox.current?.focus();
        }}
      />
    </div>
  );
}
