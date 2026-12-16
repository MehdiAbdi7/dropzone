"use client";

import { PAYMENT_METHOD_LABELS } from "@/config/catalog";
import type { History, HistoryChannelType } from "@/features/admin/api/historyApi";
import type { Statistics } from "@/features/admin/api/statisticsApi";
import { useCostReveal } from "@/features/admin/costs/CostGuard";
import { CHANNEL_LABELS, CHANNEL_ORDER } from "@/features/admin/history/HistoryChannels";
import { averageBasket, evolution, PROFIT_KEY } from "@/features/admin/history/historyStats";
import { summaryWords, type HistoryView } from "@/features/admin/history/historyView";
import { formatPrice } from "@/lib/format";
import type { PaymentMethod } from "@/types/api";
import BestSellers from "./BestSellers";
import SalesChart from "./SalesChart";
import { hourly, soldBetween, trend } from "./statisticsView";

type Totals = History["totals"];

type Props = {
  history: History;
  statistics: Statistics;
  previous: Totals | undefined;
  range: { from: string; to: string };
  view: HistoryView;
  today: string;
  compare: string;
  onChannel: (type: HistoryChannelType) => void;
  onPrevious: () => void;
};

const METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];
const BACK_LABELS: Record<HistoryView["kind"], string> = {
  day: "Voir la veille",
  week: "Voir les 7 jours d'avant",
  month: "Voir le mois d'avant",
  year: "Voir l'année d'avant",
  custom: "Voir la période d'avant",
};
const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`;

// Le résumé de la page Statistiques (refait le 16/12, pour les gérants) : ce qu'on a vendu, l'argent reçu et le bénéfice en
// gros, le graphique des ventes, où on a vendu et ce qui se vend le plus, puis les commandes en ligne. Des mots de tous les
// jours, rien en double. Une période sans rien affiche une seule phrase, pas dix cartes à zéro.
export default function Summary({ history, statistics, previous, range, view, today, compare, onChannel, onPrevious }: Props) {
  const { totals, channels } = history;
  const repairs = view.type === "repair";
  const words = summaryWords(view.type);
  const sold = repairs ? [] : soldBetween(history.orders, range.from, range.to);
  const online = onlineRows(history, statistics);
  const nothing = totals.salesCount === 0 && totals.collected === 0;

  if (nothing) {
    const when = view.kind === "day" ? (view.anchor === today ? "aujourd'hui" : "ce jour-là") : "sur cette période";
    return (
      <div className="space-y-4">
        <section className="card flex flex-col items-center gap-3 px-4 py-10 text-center sm:py-14">
          <span aria-hidden="true" className="grid h-14 w-14 place-items-center rounded-full bg-surface-2 text-2xl">
            🧾
          </span>
          <h2 className="text-xl sm:text-2xl">Aucune vente {when}</h2>
          <p className="max-w-md text-ink-muted">Les ventes apparaissent ici dès qu&apos;un client paie, au magasin, en livraison ou en réservation.</p>
          <button type="button" className="btn btn-secondary btn-small" onClick={onPrevious}>
            ← {BACK_LABELS[view.kind]}
          </button>
        </section>
        {online.length > 0 ? <OnlineOrders rows={online} /> : null}
      </div>
    );
  }

  const day = range.from === range.to;
  // Tous les jours du mois, même ceux à venir (demande de Mehdi, 16/12) : le mois se lit en entier.
  const points = day ? hourly(sold) : trend(sold.map((order) => ({ date: order.saleDate as string, amount: order.total })), range, history.days);
  const monthly = points.length > 0 && points[0].key.length === 7;
  const chartTitle = day ? "Les ventes heure par heure" : monthly ? "Les ventes mois par mois" : "Les ventes jour par jour";
  const bestWord = day ? "Le meilleur moment" : monthly ? "Le meilleur mois" : "Le meilleur jour";
  const delta = (pick: (t: Totals) => number) => (previous ? evolution(pick(totals), pick(previous)) : null);
  const methods = METHODS.filter((method) => totals.byMethod[method] > 0);

  return (
    <div className="space-y-4">
      {/* Les trois chiffres dans une seule carte basse : le graphique doit se voir en entier dès l'arrivée (16/12). */}
      <section aria-label="L'essentiel" className="card grid grid-cols-2 sm:grid-cols-3 sm:divide-x sm:divide-line">
        <Figure
          label={repairs ? "Réparations rendues" : "Vendu"}
          value={formatPrice(totals.revenue)}
          line={plural(totals.salesCount, repairs ? "réparation" : "vente")}
          change={delta((t) => t.revenue)}
          compare={compare}
        />
        <Figure
          label="Argent reçu"
          value={formatPrice(totals.collected)}
          line={methods.length > 0 ? methods.map((method) => `${PAYMENT_METHOD_LABELS[method]} ${formatPrice(totals.byMethod[method])}`).join(" · ") : "Rien reçu"}
          change={delta((t) => t.collected)}
          compare={compare}
        />
        <Profit totals={totals} change={delta((t) => t.profit)} compare={compare} note={words.profitNote} />
      </section>

      {repairs ? null : <SalesChart title={chartTitle} points={points} bestWord={bestWord} />}
      {totals.salesCount > 0 && !repairs ? (
        <p className="text-sm text-ink-muted">
          En moyenne <span className="font-semibold text-ink">{formatPrice(averageBasket(totals.revenue, totals.salesCount))}</span> par vente
          {totals.discount > 0 ? (
            <>
              {" "}
              · <span className="font-semibold text-ink">{formatPrice(totals.discount)}</span> de réductions accordées
            </>
          ) : null}
        </p>
      ) : null}

      {repairs ? null : <BestSellers lines={statistics.lines} />}

      {/* Où on a vendu et les commandes en ligne côte à côte sur grand écran ; seul, « Où on a vendu » prend la largeur. */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className={online.length > 0 ? "min-w-0" : "min-w-0 lg:col-span-2"}>
          <WhereSold channels={channels} current={view.type} onChannel={onChannel} />
        </div>
        {online.length > 0 ? <OnlineOrders rows={online} /> : null}
      </div>
    </div>
  );
}

// L'écart avec la période d'avant, en signe ET en couleur (une couleur seule ne suffit pas) ; les mots en plus quand la
// place le permet. Rien quand il n'y a rien à comparer.
function Change({ value, compare }: { value: number | null; compare: string }) {
  if (value === null) return null;
  const up = value > 0;
  return (
    <span className="text-xs sm:text-sm">
      <span className={value === 0 ? "font-bold text-ink-muted" : up ? "font-bold text-green-deep" : "font-bold text-red"}>
        {value === 0 ? "= " : up ? "▲ +" : "▼ "}
        {Math.abs(value)} %
      </span>
      <span className="hidden text-ink-muted sm:inline"> {compare}</span>
    </span>
  );
}

// Un chiffre : son nom, le montant, son détail. Sur téléphone, les deux montants côte à côte et le bénéfice (`wide`) sur une
// ligne en dessous ; sur écran large, trois colonnes.
function Cell({ label, line, value, wide = false }: { label: string; line: React.ReactNode; value: React.ReactNode; wide?: boolean }) {
  return (
    <div
      className={
        wide
          ? "col-span-2 flex min-w-0 items-center justify-between gap-3 border-t border-line px-3 py-1.5 sm:col-span-1 sm:flex-col sm:items-start sm:justify-start sm:gap-0.5 sm:border-t-0 sm:px-4 sm:py-3"
          : "flex min-w-0 flex-col gap-0.5 px-3 py-2 sm:px-4 sm:py-3"
      }
    >
      <h2 className="text-xs font-bold tracking-wide text-ink-muted uppercase">{label}</h2>
      {/* Jamais coupé par « … » : un montant doit se lire en entier. */}
      <div className="font-display text-base leading-tight font-extrabold tabular-nums min-[360px]:text-lg sm:text-2xl">{value}</div>
      <p className={wide ? "hidden text-xs break-words sm:block sm:text-sm" : "text-xs break-words sm:text-sm"}>{line}</p>
    </div>
  );
}

function Figure({ label, value, line, change, compare }: { label: string; value: React.ReactNode; line: string; change: number | null; compare: string }) {
  return (
    <Cell
      label={label}
      value={value}
      line={
        <>
          <span className="hidden sm:inline">{line} </span>
          {/* Sur téléphone, l'écart seul : le détail est dans « Toutes les ventes » et la feuille imprimée. */}
          <span className="whitespace-nowrap sm:block sm:whitespace-normal">
            <Change value={change} compare={compare} />
          </span>
          {change === null ? <span className="sm:hidden">{line}</span> : null}
        </>
      }
    />
  );
}

// Le bénéfice, caché derrière le code : à la place du montant, des points à toucher.
function Profit({ totals, change, compare, note }: { totals: Totals; change: number | null; compare: string; note: string }) {
  const { visible, reveal, hide } = useCostReveal(PROFIT_KEY);
  const missing = totals.unknownCostSales;
  // L'écart se cache avec le bénéfice : comparé au chiffre d'affaires, il dirait la marge.
  const shownChange = visible ? <Change value={change} compare={compare} /> : null;
  return (
    <Cell
      wide
      label="Bénéfice"
      line={
        visible ? (
          <>
            {missing > 0 ? `${plural(missing, "vente")} sans prix d'achat` : note} {shownChange}
          </>
        ) : (
          "Caché : touche les points"
        )
      }
      value={
        visible ? (
          <button type="button" onClick={hide} title="Toucher pour cacher" className="tabular-nums">
            {formatPrice(totals.profit)}
          </button>
        ) : (
          <button type="button" onClick={reveal} className="px-2 tracking-[0.2em] text-ink-muted">
            <span aria-hidden="true">••••</span>
            <span className="sr-only">Bénéfice caché : toucher pour saisir le code</span>
          </button>
        )
      }
    />
  );
}

// Où on a vendu : le montant de chaque canal, sa part en barre, le nombre de ventes. Toucher une ligne ne garde que ce canal
// sur toute la page. Les canaux sans rien ne sont pas montrés.
function WhereSold({ channels, current, onChannel }: { channels: History["channels"]; current: HistoryChannelType | undefined; onChannel: (type: HistoryChannelType) => void }) {
  const rows = CHANNEL_ORDER.filter((type) => channels[type].revenue !== 0 || channels[type].salesCount > 0);
  const total = rows.reduce((sum, type) => sum + Math.max(channels[type].revenue, 0), 0);
  return (
    <section aria-labelledby="where-sold" className="card min-w-0 space-y-3 p-4 sm:p-5">
      <div>
        <h2 id="where-sold" className="text-lg">
          Où on a vendu
        </h2>
        <p className="text-sm text-ink-muted">Touche une ligne pour ne voir qu&apos;elle.</p>
      </div>
      {rows.length === 0 ? (
        <p className="text-ink-muted">Rien de vendu sur cette période.</p>
      ) : (
        <ul className="space-y-1">
          {rows.map((type) => {
            const channel = channels[type];
            const share = total > 0 ? Math.max(channel.revenue, 0) / total : 0;
            return (
              <li key={type}>
                <button
                  type="button"
                  onClick={() => onChannel(type)}
                  aria-pressed={current === type}
                  className="block w-full rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-surface-2 aria-pressed:bg-blue-soft"
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-bold">{CHANNEL_LABELS[type]}</span>
                    <span className="shrink-0 font-bold tabular-nums">{formatPrice(channel.revenue)}</span>
                  </span>
                  <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                    <span className="stats-grow block h-full rounded-full bg-blue" style={{ width: `${share * 100}%` }} />
                  </span>
                  <span className="mt-1 flex justify-between gap-3 text-sm text-ink-muted">
                    <span>{plural(channel.salesCount, type === "repair" ? "réparation" : "vente")}</span>
                    <span className="tabular-nums">{share > 0 && share < 0.005 ? "moins de 1 %" : `${Math.round(share * 100)} %`}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

type OnlineRow = { name: string; parts: { label: string; value: number; tone: string }[] };

// Les livraisons et les réservations de la période, en phrases courtes : « 4 livrées · 2 en route · 1 retour ».
function onlineRows(history: History, statistics: Statistics): OnlineRow[] {
  const rows: OnlineRow[] = [
    {
      name: "Livraisons",
      parts: [
        { label: "livrée", value: history.channels.delivery.salesCount, tone: "var(--green-deep)" },
        { label: "en route", value: statistics.delivery.pending, tone: "var(--chart-2)" },
        { label: "retour", value: statistics.delivery.lost, tone: "var(--red)" },
        { label: "annulée", value: statistics.delivery.cancelled, tone: "var(--ink-muted)" },
      ],
    },
    {
      name: "Réservations",
      parts: [
        { label: "récupérée", value: history.channels.pickup.salesCount, tone: "var(--green-deep)" },
        { label: "en attente", value: statistics.pickup.pending, tone: "var(--chart-2)" },
        { label: "expirée", value: statistics.pickup.lost, tone: "var(--red)" },
        { label: "annulée", value: statistics.pickup.cancelled, tone: "var(--ink-muted)" },
      ],
    },
  ];
  return rows.filter((row) => row.parts.some((part) => part.value > 0));
}

function OnlineOrders({ rows }: { rows: OnlineRow[] }) {
  // « en route » et « en attente » ne prennent pas de « s ».
  const word = (label: string, value: number) => (value > 1 && !label.startsWith("en ") ? `${label}s` : label);
  return (
    <section aria-labelledby="online" className="card min-w-0 space-y-3 p-4 sm:p-5">
      <h2 id="online" className="text-lg">
        Commandes en ligne
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
        {rows.map((row) => (
          <div key={row.name} className="rounded-xl bg-surface-2 p-3">
            <h3 className="font-bold">{row.name}</h3>
            <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
              {row.parts
                .filter((part) => part.value > 0)
                .map((part) => (
                  <li key={part.label} className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: part.tone }} />
                    <span className="font-extrabold tabular-nums">{part.value}</span> {word(part.label, part.value)}
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
