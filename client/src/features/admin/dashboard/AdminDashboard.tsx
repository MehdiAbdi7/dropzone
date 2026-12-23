"use client";

import { useState } from "react";
import { CallIcon, PackageIcon, StoreIcon, SwapIcon, WalletIcon } from "@/components/ui/icons";
import { STATUS_LABELS } from "@/config/catalog";
import { useTradeInsQuery } from "@/features/admin/api/exchangeApi";
import { useStatsQuery } from "@/features/admin/api/ordersApi";
import { useOverviewQuery, type OverviewDays } from "@/features/admin/api/overviewApi";
import ChannelsCard from "@/features/admin/dashboard/ChannelsCard";
import { DashboardRow } from "@/features/admin/dashboard/DashboardCard";
import DayHero from "@/features/admin/dashboard/DayHero";
import TodoList, { type TodoItem } from "@/features/admin/dashboard/TodoList";
import { ordersHref } from "@/features/admin/navConfig";
import EditDialog from "@/features/admin/products/EditDialog";
import Loading from "@/features/admin/ui/Loading";
import { formatPrice } from "@/lib/format";

// L'accueil de l'admin (refait le 23/12) : tout tient sur un écran d'ordinateur. Ce qui attend le magasin sur une
// rangée, puis le chiffre du jour et sa courbe à côté de la roue des ventes par canal. Le détail (articles vendus, mois) est dans Statistiques.
export default function AdminDashboard() {
  const [pickupsOpen, setPickupsOpen] = useState(false);
  const [days, setDays] = useState<OverviewDays>(7);
  const { data: stats, isError } = useStatsQuery(undefined, { pollingInterval: 60_000 });
  const overview = useOverviewQuery(days, { pollingInterval: 60_000 });
  // Hier et aujourd'hui viennent de la série de 7 jours, quelle que soit la période choisie sur le graphique.
  const week = useOverviewQuery(7, { pollingInterval: 60_000 });
  // Les téléphones repris en échange qui attendent un prix de revente (lot 5).
  const { data: tradeIns } = useTradeInsQuery("pending", { pollingInterval: 60_000 });

  if (isError) {
    return (
      <p role="alert" className="tone-note" data-tone="red">
        Le tableau de bord ne répond pas. Réessayez dans un instant.
      </p>
    );
  }
  if (!stats) {
    return <Loading />;
  }

  const counts = stats.ordersByStatus;
  const todo: TodoItem[] = [
    { label: STATUS_LABELS.pending, hint: "Clients à appeler", icon: CallIcon, tone: "red", count: counts.pending ?? 0, href: ordersHref("pending") },
    { label: STATUS_LABELS.confirmed, hint: "Colis à expédier", icon: PackageIcon, tone: "blue", count: counts.confirmed ?? 0, href: ordersHref("confirmed") },
    { label: STATUS_LABELS.delivered, hint: "À encaisser", icon: WalletIcon, tone: "amber", count: counts.delivered ?? 0, href: ordersHref("delivered") },
    { label: "Attendus ici", hint: "Passages du jour", icon: StoreIcon, tone: "blue", count: stats.pickupsToday.length, onClick: () => setPickupsOpen(true) },
    // Les reprises sont en stock mais PAS en vente : elles attendent le prix de revente de l'admin.
    { label: "Reprises", hint: "Prix à fixer", icon: SwapIcon, tone: "red", count: tradeIns?.length ?? 0, href: "/admin/reprises" },
  ];

  const [yesterday, today] = week.data?.series.slice(-2) ?? [];

  return (
    <div className="dash">
      <TodoList items={todo} />
      {overview.isError ? (
        <p role="alert" className="card dash-main p-4 text-sm font-semibold text-red">
          Les graphiques ne répondent pas, réessayez dans un instant.
        </p>
      ) : (
        // Pendant le changement de période, l'ancienne réponse reste affichée (RTK Query la garde).
        <DayHero
          today={today}
          yesterday={yesterday}
          series={overview.data?.series}
          days={days}
          onDays={setDays}
          profitUnknown={overview.data?.profitUnknown ?? 0}
          loading={overview.isLoading}
        />
      )}
      <ChannelsCard channels={overview.data?.channels} days={days} loading={overview.isLoading} />

      <EditDialog open={pickupsOpen} title="Attendus aujourd'hui" size="sm" onClose={() => setPickupsOpen(false)}>
        {stats.pickupsToday.length === 0 ? (
          <p className="text-sm text-ink-muted">Aucun client n&apos;a réservé pour aujourd&apos;hui.</p>
        ) : (
          <ul className="divide-y divide-line">
            {stats.pickupsToday.map((pickup) => (
              <DashboardRow
                key={pickup.id}
                href={`/admin/commandes/${pickup.id}`}
                title={pickup.fullName}
                note={`${pickup.pickupTime.replace(":", "h")} · ${pickup.reference}`}
                value={formatPrice(pickup.total)}
              />
            ))}
          </ul>
        )}
      </EditDialog>
    </div>
  );
}
