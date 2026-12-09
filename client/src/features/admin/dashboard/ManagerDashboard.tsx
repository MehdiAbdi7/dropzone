"use client";

import Link from "next/link";
import { useDeliverySummaryQuery } from "@/features/admin/api/deliveriesApi";
import { useAdminOrdersQuery } from "@/features/admin/api/ordersApi";
import { formatPrice } from "@/lib/format";
import { cardFigures, DashboardCard, DashboardList } from "./DashboardCard";
import PickupsList from "./PickupsList";

// L'accueil du responsable commande (04/12) : ce qu'il faut confirmer, où en sont les colis, qui passe aujourd'hui.
export default function ManagerDashboard() {
  const toConfirm = useAdminOrdersQuery({ type: "delivery", stage: "new", page: 1, limit: 5 }, { pollingInterval: 60_000 });
  const deliveries = useDeliverySummaryQuery(undefined, { pollingInterval: 60_000 });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl sm:text-3xl">Tableau de bord</h1>

      <div className="grid gap-3 min-[360px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <DashboardCard
          title="Commandes à confirmer"
          href="/admin/commandes"
          {...cardFigures(toConfirm, (page) => String(page.pagination.total), () => "à livrer, client à appeler")}
        />
        <DashboardCard
          title="Livraisons en cours"
          href="/admin/livraisons"
          {...cardFigures(deliveries, (summary) => String(summary.inProgress.count), (summary) => formatPrice(summary.inProgress.total))}
        />
        <DashboardCard
          title="Argent à encaisser"
          href="/admin/livraisons"
          {...cardFigures(deliveries, (summary) => formatPrice(summary.toCollect.total), (summary) => `${summary.toCollect.count} colis livré(s)`)}
        />
        <DashboardCard
          title="Colis retournés"
          href="/admin/livraisons"
          {...cardFigures(deliveries, (summary) => String(summary.returned.count), (summary) => `${formatPrice(summary.returned.fees)} de frais de retour`)}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <DashboardList
          title="À confirmer"
          query={toConfirm}
          items={toConfirm.data?.data ?? []}
          empty="Aucune commande à confirmer."
          href="/admin/commandes"
          linkLabel="Les commandes"
          render={(order) => (
            <li key={order.id}>
              <Link href={`/admin/commandes/${order.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2 hover:text-blue-ink">
                <span>
                  {order.fullName} <span className="text-ink-muted">· {order.wilaya}</span>
                </span>
                <span className="font-semibold tabular-nums">{formatPrice(order.total)}</span>
              </Link>
            </li>
          )}
        />
        <PickupsList />
      </div>
    </div>
  );
}
