import type { History, HistoryChannelType } from "@/features/admin/api/historyApi";
import type { Statistics } from "@/features/admin/api/statisticsApi";
import { ChannelsBreakdown, MethodsBreakdown } from "@/features/admin/history/HistoryBreakdown";
import HistoryKpis from "@/features/admin/history/HistoryKpis";
import ShareDonut from "./ShareDonut";
import Splits from "./Splits";
import { byWeekday, soldBetween, trend } from "./statisticsView";
import TrendChart from "./TrendChart";
import WeekdayChart from "./WeekdayChart";

// Les activités, toujours dans le même ordre et la même couleur.
const ACTIVITIES = [
  { key: "in_store", label: "Magasin", color: "var(--chart-1)" },
  { key: "exchange", label: "Échanges", color: "var(--chart-2)" },
  { key: "delivery", label: "Livraisons", color: "var(--chart-3)" },
  { key: "pickup", label: "Réservations", color: "var(--chart-4)" },
  { key: "repair", label: "Réparations", color: "var(--chart-5)" },
] as const;

type Props = {
  history: History;
  statistics: Statistics;
  previous: History["totals"] | undefined;
  range: { from: string; to: string };
  tab: HistoryChannelType | undefined;
  versus: string;
  hrefFor: (type: HistoryChannelType | undefined) => string;
};

// La vue d'ensemble : les chiffres clés comparés à la période d'avant, puis les graphiques.
export default function Board({ history, statistics, previous, range, tab, versus, hrefFor }: Props) {
  const { channels } = history;
  // Sous l'onglet Réparations, les commandes de la réponse ne sont pas des réparations : aucune vente à dessiner.
  const sales = tab === "repair" ? [] : soldBetween(history.orders, range.from, range.to).map((order) => ({ date: order.saleDate as string, amount: order.total }));
  const units = (condition: "new" | "refurbished") =>
    statistics.lines.filter((line) => line.condition === condition).reduce((sum, line) => sum + line.units, 0);
  const { delivery, pickup, tradeIns, repairsReceived } = statistics;
  const outcome = (name: string, done: number, counts: Statistics["delivery"], lost: string) => ({
    name,
    parts: [
      { label: "Encaissées", value: done, color: "var(--green-deep)" },
      { label: "En cours", value: counts.pending, color: "var(--chart-2)" },
      { label: lost, value: counts.lost, color: "var(--red)" },
      { label: "Annulées", value: counts.cancelled, color: "var(--ink-muted)" },
    ],
  });
  // Sur un seul jour, ni évolution ni jours de la semaine : une barre ne montre rien.
  const oneDay = range.from === range.to;

  return (
    <>
      <HistoryKpis totals={history.totals} previous={previous} tab={tab} versus={versus} />
      <div className="grid gap-4 xl:grid-cols-3">
        {oneDay ? null : (
          <div className="min-w-0 xl:col-span-2">
            <TrendChart points={trend(sales, range, history.days)} />
          </div>
        )}
        <ShareDonut
          title="D'où vient l'argent"
          slices={ACTIVITIES.map((activity) => ({ label: activity.label, color: activity.color, value: channels[activity.key].revenue }))}
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <ChannelsBreakdown channels={channels} current={tab} hrefFor={hrefFor} />
        <MethodsBreakdown totals={history.totals} />
        <Splits
          title="Ce qui se vend"
          rows={[
            {
              name: "Articles vendus",
              parts: [
                { label: "Neuf", value: units("new"), color: "var(--chart-1)" },
                { label: "Occasion", value: units("refurbished"), color: "var(--chart-2)" },
              ],
            },
          ]}
        />
        <Splits
          title="Commandes à distance"
          rows={[
            outcome("Livraisons", channels.delivery.salesCount, delivery, "Retours"),
            outcome("Réservations", channels.pickup.salesCount, pickup, "Expirées"),
          ]}
        />
        {oneDay ? null : <WeekdayChart days={byWeekday(sales)} />}
        <section aria-label="Atelier et reprises" className="card grid grid-cols-3 content-center gap-3 p-4 text-center sm:p-5">
          {[
            { label: "Appareils reçus à réparer", value: repairsReceived },
            { label: "Réparations rendues", value: channels.repair.salesCount },
            { label: "Appareils repris en échange", value: tradeIns.count },
          ].map((item) => (
            <p key={item.label}>
              <span className="block font-display text-3xl font-extrabold">{item.value}</span>
              <span className="block text-sm text-ink-muted">{item.label}</span>
            </p>
          ))}
        </section>
      </div>
    </>
  );
}
