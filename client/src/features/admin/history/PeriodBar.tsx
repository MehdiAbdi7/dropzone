"use client";

import { ArrowLeftIcon, ArrowRightIcon } from "@/components/ui/icons";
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
  const range = viewRange(view);
  const { title, detail } = friendlyTitle(view, today);
  const atToday = reachesToday(view, today);
  // Une date choisie après aujourd'hui revient à aujourd'hui : la roue de l'iPhone ne respecte pas `max`.
  const day = (value: string) => (value > today ? today : value);

  return (
    <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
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

      {kind === "custom" ? (
        // Une ligne par date sur téléphone : deux champs date côte à côte ne tiennent pas sur un iPhone.
        <div className="grid gap-2 sm:flex sm:items-center">
          <DateField label="Du" value={view.from ?? anchor} today={today} onPick={(value) => onChange({ from: day(value) })} />
          <DateField label="Au" value={anchor} today={today} onPick={(value) => onChange({ anchor: day(value) })} />
        </div>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <button type="button" className="btn btn-secondary btn-small h-11 w-11 shrink-0 px-0 text-lg" aria-label="Période précédente" onClick={() => onChange(shiftView(view, -1))}>
              <ArrowLeftIcon size={18} />
            </button>
            {/* Le nom de la période, avec le vrai champ date posé dessus, transparent : sur iPhone, toucher le nom touche
                le champ, et c'est lui qui ouvre le calendrier (un calendrier caché ouvert par un bouton n'y marche pas).
                Sur ordinateur, un clic sur le champ n'ouvre que la saisie : `showPicker` ouvre le calendrier. */}
            <div className="relative min-w-0 flex-1 rounded-xl px-2 py-1 text-center transition-colors focus-within:bg-surface-2 hover:bg-surface-2 sm:w-56 sm:flex-none">
              <span className="block font-display text-lg leading-tight font-extrabold" aria-hidden="true">
                {title}
              </span>
              <span className="block text-sm text-ink-muted" aria-hidden="true">
                {detail ?? "Choisir une date"} ▾
              </span>
              <input
                type="date"
                aria-label={`${title}${detail ? `, ${detail}` : ""}. Choisir une autre date`}
                className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
                value={anchor}
                max={today}
                onClick={(event) => openCalendar(event.currentTarget)}
                onChange={(event) => event.target.value && onChange({ anchor: day(event.target.value) })}
              />
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-small h-11 w-11 shrink-0 px-0 text-lg disabled:opacity-30"
              aria-label="Période suivante"
              disabled={atToday}
              onClick={() => onChange(shiftView(view, 1))}
            >
              <ArrowRightIcon size={18} />
            </button>
          </div>
          {/* Le retour au présent, seulement quand on n'y est plus : sur sa propre ligne sur téléphone, pour que les flèches
              gardent leur place. */}
          {atToday ? null : (
            <button type="button" className="btn btn-secondary btn-small w-full shrink-0 sm:w-auto" onClick={() => onChange({ anchor: today })}>
              Revenir à aujourd&apos;hui
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// Ouvre le calendrier du navigateur ; un navigateur qui ne sait pas le faire garde sa saisie normale.
function openCalendar(input: HTMLInputElement) {
  try {
    input.showPicker();
  } catch {
    // Rien : le champ est déjà touché, le navigateur fait ce qu'il sait faire.
  }
}

// Un champ date des dates libres : le mot à gauche, le champ sur toute la largeur restante. `min-w-0` et `appearance-none` :
// sans eux, le champ date de l'iPhone garde sa largeur à lui et sort de l'écran.
function DateField({ label, value, today, onPick }: { label: string; value: string; today: string; onPick: (value: string) => void }) {
  return (
    <label className="flex min-w-0 items-center gap-2 text-sm font-semibold">
      <span className="w-6 shrink-0">{label}</span>
      <input
        type="date"
        className="input block min-w-0 flex-1 appearance-none text-left sm:w-44 sm:flex-none"
        value={value}
        max={today}
        onClick={(event) => openCalendar(event.currentTarget)}
        onChange={(event) => event.target.value && onPick(event.target.value)}
      />
    </label>
  );
}
