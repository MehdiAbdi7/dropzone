"use client";

import { CallIcon, ReturnIcon, TruckIcon, WalletIcon } from "@/components/ui/icons";
import { useDeliverySummaryQuery } from "@/features/admin/api/deliveriesApi";
import { useAdminOrdersQuery } from "@/features/admin/api/ordersApi";
import StatTile from "@/features/admin/ui/StatTile";
import { formatPrice } from "@/lib/format";
import { cardFigures, DashboardList, DashboardRow } from "./DashboardCard";
import PickupsList from "./PickupsList";

// L'accueil du responsable commande (04/12) : ce qu'il faut confirmer, où en sont les colis, qui passe aujourd'hui.
export default function ManagerDashboard() {
  const toConfirm = useAdminOrdersQuery({ type: "delivery", stage: "new", page: 1, limit: 5 }, { pollingInterval: 60_000 });
  const deliveries = useDeliverySummaryQuery(undefined, { pollingInterval: 60_000 });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile
          icon={CallIcon}
          tone={toConfirm.data?.pagination.total ? "red" : "muted"}
          label="À confirmer"
          href="/admin/livraisons"
          {...cardFigures(toConfirm, (page) => String(page.pagination.total), () => "clients à appeler")}
        />
        <StatTile
          icon={TruckIcon}
          label="En cours"
          href="/admin/livraisons"
          {...cardFigures(deliveries, (summary) => String(summary.inProgress.count), (summary) => formatPrice(summary.inProgress.total))}
        />
        <StatTile
          icon={WalletIcon}
          tone="amber"
          label="À encaisser"
          href="/admin/livraisons"
          {...cardFigures(deliveries, (summary) => formatPrice(summary.toCollect.total), (summary) => `${summary.toCollect.count} colis livré${summary.toCollect.count > 1 ? "s" : ""}`)}
        />
        <StatTile
          icon={ReturnIcon}
          tone="muted"
          label="Retournés"
          href="/admin/livraisons"
          {...cardFigures(deliveries, (summary) => String(summary.returned.count), (summary) => `${formatPrice(summary.returned.fees)} de frais de retour`)}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DashboardList
          title="Clients à appeler"
          query={toConfirm}
          items={toConfirm.data?.data ?? []}
          empty="Toutes les commandes sont confirmées."
          href="/admin/livraisons"
          linkLabel="Livraisons"
          render={(order) => (
            <DashboardRow
              key={order.id}
              href={`/admin/commandes/${order.id}`}
              title={order.fullName}
              note={[order.wilaya, order.reference].filter(Boolean).join(" · ")}
              value={formatPrice(order.total)}
            />
          )}
        />
        <PickupsList />
      </div>
    </div>
  );
}
