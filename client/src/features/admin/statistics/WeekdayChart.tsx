import { formatPrice } from "@/lib/format";
import type { byWeekday } from "./statisticsView";

// Les jours qui vendent : le plus fort en couleur pleine et nommé sous le graphique, les autres en retrait.
export default function WeekdayChart({ days }: { days: ReturnType<typeof byWeekday> }) {
  const max = Math.max(0, ...days.map((day) => day.count));
  const best = days.find((day) => max > 0 && day.count === max);
  return (
    <section aria-label="Jours de la semaine" className="card flex flex-col gap-3 p-4 sm:p-5">
      <h2 className="text-lg">Quels jours vendent le plus</h2>
      <ul className="flex h-40 items-end gap-2">
        {days.map((day) => (
          <li
            key={day.label}
            className="flex h-full flex-1 flex-col items-center justify-end gap-1"
            title={`${day.label} : ${day.count} vente(s), ${formatPrice(day.amount)}`}
          >
            <span className="text-xs font-bold tabular-nums">{day.count}</span>
            <span
              aria-hidden
              className="stats-bar w-full max-w-9 rounded-t"
              style={{ height: `${max === 0 ? 0 : (day.count / max) * 70}%`, minHeight: 2, background: "var(--chart-1)", opacity: day === best ? 1 : 0.4 }}
            />
            <span className="text-xs text-ink-muted">{day.label}</span>
          </li>
        ))}
      </ul>
      <p className="text-sm text-ink-muted">{best ? `Meilleur jour : ${best.label}, ${formatPrice(best.amount)}.` : "Aucune vente sur la période."}</p>
    </section>
  );
}
