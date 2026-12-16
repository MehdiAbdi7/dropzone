import { formatPrice } from "@/lib/format";
import { change } from "./statisticsView";

export type Figures = { revenue: number; count: number; units: number };

// L'évolution contre la période d'avant : la flèche et le signe la disent aussi sans la couleur.
function Delta({ now, before }: { now: number; before: number | undefined }) {
  const percent = before === undefined ? null : change(now, before);
  if (percent === null) return <span className="text-xs text-ink-muted">rien à comparer</span>;
  const tone = percent > 0 ? "text-green-deep" : percent < 0 ? "text-red" : "text-ink-muted";
  return (
    <span className={`text-xs font-bold ${tone}`}>
      {percent > 0 ? "▲ +" : percent < 0 ? "▼ " : ""}
      {percent} % <span className="font-normal text-ink-muted">vs avant</span>
    </span>
  );
}

// Les quatre chiffres que le patron lit d'abord.
export default function Headline({ now, before }: { now: Figures; before: Figures | undefined }) {
  const basket = (figures: Figures) => (figures.count === 0 ? 0 : Math.round(figures.revenue / figures.count));
  const tiles = [
    { label: "Chiffre d'affaires", value: formatPrice(now.revenue), now: now.revenue, before: before?.revenue, hero: true },
    { label: "Opérations", value: String(now.count), now: now.count, before: before?.count, hero: false },
    { label: "Panier moyen", value: formatPrice(basket(now)), now: basket(now), before: before && basket(before), hero: false },
    { label: "Articles vendus", value: String(now.units), now: now.units, before: before?.units, hero: false },
  ];
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      {tiles.map((tile) => (
        <li key={tile.label} className={`card flex flex-col gap-1 p-4 ${tile.hero ? "col-span-2" : "last:col-span-2 lg:last:col-span-1"}`}>
          <span className="text-sm text-ink-muted">{tile.label}</span>
          <span className={`font-display font-extrabold ${tile.hero ? "text-3xl sm:text-4xl" : "text-2xl"}`}>{tile.value}</span>
          <Delta now={tile.now} before={tile.before} />
        </li>
      ))}
    </ul>
  );
}
