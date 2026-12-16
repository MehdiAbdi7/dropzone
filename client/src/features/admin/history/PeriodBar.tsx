"use client";

import { useRef } from "react";
import { friendlyTitle, reachesToday, shiftView, viewRange, type HistoryView, type ViewKind } from "./historyView";

const KIND_TABS: { kind: ViewKind; label: string }[] = [
  { kind: "day", label: "Jour" },
  { kind: "week", label: "7 jours" },
  { kind: "month", label: "Mois" },
  { kind: "year", label: "Année" },
  { kind: "custom", label: "Dates" },
];

type Props = {
  view: HistoryView;
  today: string;
  onChange: (next: Partial<HistoryView>) => void;
};

// Le choix de la période (refait le 16/12) : une seule barre. La durée à gauche ; à droite, la période en clair
// (« Aujourd'hui », « Ce mois-ci ») entre deux flèches. Toucher son nom ouvre le calendrier : plus de champ date en double.
// La flèche « suivante » s'arrête à aujourd'hui : les jours à venir n'ont rien à montrer.
export default function PeriodBar({ view, today, onChange }: Props) {
  const { kind, anchor } = view;
  const custom = kind === "custom";
  const range = viewRange(view);
  const { title, detail } = friendlyTitle(view, today);
  const atToday = reachesToday(view, today);
  const picker = useRef<HTMLInputElement>(null);

  // Le calendrier du navigateur ; un navigateur sans `showPicker` reçoit le focus sur le champ.
  function openPicker() {
    const input = picker.current;
    if (!input) return;
    try {
      input.showPicker();
    } catch {
      input.focus();
    }
  }

  return (
    <div className="card flex flex-col gap-2 p-2 sm:p-3 lg:flex-row lg:items-center lg:justify-between">
      {/* Des boutons à bascule (aria-pressed), pas des onglets : il n'y a pas de panneau par bouton. */}
      <div role="group" aria-label="Durée de la période" className="segmented max-[359px]:[&>button]:px-1">
        {KIND_TABS.map((tab) => (
          <button
            key={tab.kind}
            type="button"
            aria-pressed={kind === tab.kind}
            // Les dates libres partent de la période affichée.
            onClick={() => onChange(tab.kind === "custom" ? { kind: "custom", from: range.from, anchor: range.to } : { kind: tab.kind, anchor })}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {custom ? (
        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <label className="flex min-w-0 flex-col gap-1 text-sm font-semibold sm:flex-row sm:items-center sm:gap-2">
            Du
            <input type="date" className="input w-full sm:w-auto" value={view.from ?? anchor} max={today} onChange={(event) => event.target.value && onChange({ from: event.target.value })} />
          </label>
          <label className="flex min-w-0 flex-col gap-1 text-sm font-semibold sm:flex-row sm:items-center sm:gap-2">
            Au
            <input type="date" className="input w-full sm:w-auto" value={anchor} max={today} onChange={(event) => event.target.value && onChange({ anchor: event.target.value })} />
          </label>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-secondary btn-small h-11 w-11 shrink-0 px-0 text-lg" aria-label="Période précédente" onClick={() => onChange(shiftView(view, -1))}>
            ←
          </button>
          {/* Le nom de la période ouvre le calendrier, posé juste dessous (invisible) pour que le navigateur l'y place. */}
          <div className="relative min-w-0 flex-1 lg:w-64 lg:flex-none">
            <button
              type="button"
              onClick={openPicker}
              className="w-full rounded-xl px-2 py-1 text-center transition-colors hover:bg-surface-2"
              aria-label={`${title}${detail ? `, ${detail}` : ""}. Choisir une autre date`}
            >
              <span className="block font-display text-lg leading-tight font-extrabold" aria-live="polite">
                {title}
              </span>
              <span className="block text-sm text-ink-muted">{detail ?? "Choisir une date ▾"}</span>
            </button>
            <input
              ref={picker}
              type="date"
              tabIndex={-1}
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-0 w-full opacity-0"
              value={anchor}
              max={today}
              onChange={(event) => event.target.value && onChange({ anchor: event.target.value })}
            />
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-small h-11 w-11 shrink-0 px-0 text-lg disabled:opacity-30"
            aria-label="Période suivante"
            disabled={atToday}
            onClick={() => onChange(shiftView(view, 1))}
          >
            →
          </button>
          {/* Un raccourci pour revenir au présent, seulement quand on n'y est plus. */}
          {atToday ? null : (
            <button type="button" className="btn btn-secondary btn-small shrink-0" onClick={() => onChange({ anchor: today })}>
              Aujourd&apos;hui
            </button>
          )}
        </div>
      )}
    </div>
  );
}
