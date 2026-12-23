"use client";

import Link from "next/link";
import { useState } from "react";
import { useTradeInsQuery } from "@/features/admin/api/exchangeApi";
import { useStatsQuery } from "@/features/admin/api/ordersApi";
import { useOverviewQuery, type OverviewDays } from "@/features/admin/api/overviewApi";
import ActivityChart from "@/features/admin/dashboard/ActivityChart";
import ChannelsCard from "@/features/admin/dashboard/ChannelsCard";
import type { Metric, OverviewPoint } from "@/features/admin/dashboard/chartMath";
import { versusYesterday } from "@/features/admin/dashboard/dashboardRules";
import { ordersHref } from "@/features/admin/navConfig";
import EditDialog from "@/features/admin/products/EditDialog";
import { formatPrice } from "@/lib/format";

// L'accueil de l'admin, court depuis le 23/12 (il faisait trois écrans de téléphone et répétait les Statistiques) :
// ce qui attend le magasin, trois chiffres du jour comparés à hier, le graphique et la roue des ventes par canal. Le
// détail (derniers articles vendus, mois) est dans Statistiques.
export default function AdminDashboard() {
  const [pickupsOpen, setPickupsOpen] = useState(false);
  const [days, setDays] = useState<OverviewDays>(7);
  const [metric, setMetric] = useState<Metric>("sales");
  const { data: stats, isError } = useStatsQuery(undefined, { pollingInterval: 60_000 });
  const overview = useOverviewQuery(days, { pollingInterval: 60_000 });
  // Hier et aujourd'hui viennent de la série de 7 jours, quelle que soit la période choisie sur le graphique.
  const week = useOverviewQuery(7, { pollingInterval: 60_000 });
  // Les téléphones repris en échange qui attendent un prix de revente (lot 5).
  const { data: tradeIns } = useTradeInsQuery("pending", { pollingInterval: 60_000 });

  if (isError) {
    return <p role="alert">Le tableau de bord ne répond pas.</p>;
  }
  if (!stats) {
    return <p className="text-ink-muted">Chargement…</p>;
  }

  const counts = stats.ordersByStatus;
  // Seulement ce qui attend un geste : une ligne à zéro n'apprend rien.
  const todo = [
    { label: "Commandes à confirmer", count: counts.pending ?? 0, href: ordersHref("pending") },
    { label: "Colis à expédier", count: counts.confirmed ?? 0, href: ordersHref("confirmed") },
    { label: "Livraisons à encaisser", count: counts.delivered ?? 0, href: ordersHref("delivered") },
    { label: "Clients attendus au magasin", count: stats.pickupsToday.length, onClick: () => setPickupsOpen(true) },
    // Les reprises sont en stock mais PAS en vente : elles attendent le prix de revente de l'admin.
    { label: "Reprises à mettre en vente", count: tradeIns?.length ?? 0, href: "/admin/reprises" },
  ].filter((item) => item.count > 0);

  const [yesterday, today] = week.data?.series.slice(-2) ?? [];
  const orders = (value: number) => `${value} commande${value > 1 ? "s" : ""}`;
  const figures: { label: string; key: keyof Pick<OverviewPoint, "collected" | "sales" | "orders">; format: (value: number) => string }[] = [
    { label: "Encaissé aujourd'hui", key: "collected", format: formatPrice },
    { label: "Ventes du jour", key: "sales", format: formatPrice },
    { label: "Commandes du jour", key: "orders", format: String },
  ];

  return (
    <div className="max-w-5xl space-y-4">
      <h1 className="text-2xl sm:text-3xl">Tableau de bord</h1>

      <section aria-labelledby="attente" className="card space-y-3 p-4">
        <h2 id="attente" className="text-lg">
          À faire aujourd&apos;hui
        </h2>
        {todo.length === 0 ? (
          <p className="text-sm text-ink-muted">Rien en attente.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {todo.map((item) => {
              const content = (
                <>
                  <span className="min-w-8 rounded-full bg-blue px-2 py-0.5 text-center text-sm font-bold tabular-nums text-on-brand">{item.count}</span>
                  <span className="text-sm font-semibold">{item.label}</span>
                </>
              );
              const className = "flex min-h-11 w-full items-center gap-3 rounded-lg border border-line bg-surface-2 px-3 py-2 text-left hover:border-blue-ink";
              return (
                <li key={item.label}>
                  {item.href ? (
                    <Link href={item.href} className={className}>
                      {content}
                    </Link>
                  ) : (
                    <button type="button" className={className} onClick={item.onClick}>
                      {content}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Une ligne par chiffre sur téléphone, trois colonnes au-delà. */}
      <dl className="card divide-y divide-line sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {figures.map(({ label, key, format }) => {
          const change = today && yesterday ? versusYesterday(today[key], yesterday[key], key === "orders" ? orders : format) : null;
          return (
            <div key={key} className="flex items-center justify-between gap-3 px-4 py-3 sm:block">
              <dt className="text-sm text-ink-muted">{label}</dt>
              <div className="text-right sm:mt-1 sm:text-left">
                <dd className="font-display text-xl font-bold tabular-nums sm:text-2xl">{today ? format(today[key]) : week.isError ? "?" : "…"}</dd>
                <dd className={`text-xs font-semibold ${change && change.trend !== 0 ? (change.trend > 0 ? "text-green" : "text-red") : "text-ink-muted"}`}>
                  {change?.text}
                </dd>
              </div>
            </div>
          );
        })}
      </dl>

      {overview.isError ? (
        <p role="alert" className="card p-4 text-sm font-semibold text-red">
          Les graphiques ne répondent pas, réessayez dans un instant.
        </p>
      ) : null}

      {/* Le graphique et la roue : côte à côte sur grand écran, l'un sous l'autre sinon. `min-w-0` : sans lui, un
          graphique large élargirait la page au lieu de s'adapter à l'écran. Pendant le changement de période,
          l'ancienne réponse reste affichée (RTK Query la garde) : seul le premier chargement montre « … ». */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2">
          <ActivityChart
            series={overview.data?.series}
            days={days}
            onDays={setDays}
            metric={metric}
            onMetric={setMetric}
            profitUnknown={overview.data?.profitUnknown ?? 0}
            loading={overview.isLoading}
          />
        </div>
        <div className="min-w-0">
          <ChannelsCard channels={overview.data?.channels} days={days} loading={overview.isLoading} />
        </div>
      </div>

      <p className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-ink-muted">
          Ventes du mois : <strong className="font-display tabular-nums text-ink">{formatPrice(stats.revenueMonth)}</strong>
        </span>
        <Link href="/admin/statistiques" className="font-semibold text-blue-ink hover:underline">
          Tout le détail dans Statistiques
        </Link>
      </p>

      <EditDialog open={pickupsOpen} title="Réservations attendues aujourd'hui" onClose={() => setPickupsOpen(false)}>
        {stats.pickupsToday.length === 0 ? (
          <p className="text-sm text-ink-muted">Aucun client n&apos;a réservé pour aujourd&apos;hui.</p>
        ) : (
          <ul className="card divide-y divide-line text-sm">
            {stats.pickupsToday.map((pickup) => (
              <li key={pickup.id}>
                <Link href={`/admin/commandes/${pickup.id}`} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 hover:text-blue-ink">
                  <span>
                    <span className="font-display font-bold tabular-nums">{pickup.pickupTime.replace(":", "h")}</span> {pickup.fullName}{" "}
                    <span className="text-ink-muted">· {pickup.reference}</span>
                  </span>
                  <span className="font-semibold tabular-nums">{formatPrice(pickup.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </EditDialog>
    </div>
  );
}
