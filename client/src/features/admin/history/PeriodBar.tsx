"use client";

import { shiftView, viewRange, viewTitle, type HistoryView, type ViewKind } from "./historyView";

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

// Le choix de la période : un jour, 7 jours, un mois, une année ou des dates libres, avec les flèches pour avancer et
// reculer et un champ date pour aller directement à un jour.
export default function PeriodBar({ view, today, onChange }: Props) {
  const { kind, anchor } = view;
  const custom = kind === "custom";
  const range = viewRange(view);
  return (
    <div className="card flex flex-wrap items-center gap-3 p-3">
      {/* Des boutons à bascule (aria-pressed), pas des onglets : il n'y a pas de panneau par onglet. */}
      <div role="group" aria-label="Durée de la période" className="segmented max-w-full overflow-x-auto max-[359px]:[&>button]:px-2">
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

      {/* Sur téléphone, les flèches et le nom de la période ont leur propre ligne (sinon le nom
          est écrasé entre elles). */}
      <div className="flex min-w-0 basis-full items-center justify-between gap-2 sm:flex-1 sm:basis-auto sm:justify-center">
        <button type="button" className="btn btn-secondary btn-small" aria-label="Période précédente" onClick={() => onChange(shiftView(view, -1))}>
          ←
        </button>
        <h2 className="min-w-0 flex-1 text-center font-display text-lg font-bold sm:flex-none" aria-live="polite">
          {viewTitle(view)}
        </h2>
        <button type="button" className="btn btn-secondary btn-small" aria-label="Période suivante" onClick={() => onChange(shiftView(view, 1))}>
          →
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {custom ? (
          <>
            <label className="flex items-center gap-2 text-sm">
              Du
              <input type="date" className="input w-auto" value={view.from ?? anchor} max={today} onChange={(event) => event.target.value && onChange({ from: event.target.value })} />
            </label>
            <label className="flex items-center gap-2 text-sm">
              Au
              <input type="date" className="input w-auto" value={anchor} max={today} onChange={(event) => event.target.value && onChange({ anchor: event.target.value })} />
            </label>
          </>
        ) : (
          <>
            <label className="sr-only" htmlFor="history-day">
              Aller à un jour
            </label>
            <input id="history-day" className="input w-auto" type="date" value={anchor} max={today} onChange={(event) => event.target.value && onChange({ anchor: event.target.value })} />
            <button type="button" className="btn btn-secondary btn-small" onClick={() => onChange({ anchor: today })}>
              Aujourd&apos;hui
            </button>
          </>
        )}
      </div>
    </div>
  );
}
