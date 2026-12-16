// Des barres partagées : « neuf ou occasion », et ce que deviennent les livraisons et les réservations. Chaque part est
// écrite en toutes lettres sous sa barre.
export type Part = { label: string; value: number; color: string };

export default function Splits({ title, rows }: { title: string; rows: { name: string; parts: Part[] }[] }) {
  return (
    <section aria-label={title} className="card flex flex-col gap-4 p-4 sm:p-5">
      <h2 className="text-lg">{title}</h2>
      {rows.map((row) => {
        const total = row.parts.reduce((sum, part) => sum + part.value, 0);
        return (
          <div key={row.name} className="space-y-1.5">
            <p className="flex items-baseline justify-between text-sm">
              <span className="font-semibold">{row.name}</span>
              <span className="text-ink-muted tabular-nums">{total} en tout</span>
            </p>
            <div aria-hidden className="stats-grow flex h-3 gap-0.5 overflow-hidden rounded-full bg-surface-2">
              {row.parts.map((part) => (part.value > 0 ? <span key={part.label} style={{ flexGrow: part.value, background: part.color }} /> : null))}
            </div>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
              {row.parts.map((part) => (
                <li key={part.label} className="flex items-center gap-1.5">
                  <span aria-hidden className="size-2.5 rounded-full" style={{ background: part.color }} />
                  {part.label} <span className="font-bold tabular-nums">{part.value}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
