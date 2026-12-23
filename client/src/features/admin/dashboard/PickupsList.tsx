"use client";

import { useAdminOrdersQuery } from "@/features/admin/api/ordersApi";
import { algiersDate } from "@/lib/algiersTime";
import { formatPrice } from "@/lib/format";
import { useNow } from "@/lib/useNow";
import { DashboardList, DashboardRow } from "./DashboardCard";
import { todaysPickups } from "./dashboardRules";

// Les réservations attendues aujourd'hui : le même bloc pour le vendeur et le responsable commande.
export default function PickupsList() {
  const now = useNow();
  const query = useAdminOrdersQuery({ type: "pickup", status: "reserved", page: 1, limit: 50 }, { pollingInterval: 60_000 });
  const pickups = now ? todaysPickups(query.data?.data ?? [], algiersDate(now)) : [];

  return (
    <DashboardList
      title="Attendus aujourd'hui"
      query={query}
      items={pickups}
      empty="Aucun client n'a réservé pour aujourd'hui."
      href="/admin/commandes?type=pickup"
      linkLabel="Réservations"
      render={(order) => (
        <DashboardRow
          key={order.id}
          href={`/admin/commandes/${order.id}`}
          title={order.fullName}
          note={[order.pickupTime?.replace(":", "h"), order.reference].filter(Boolean).join(" · ")}
          value={formatPrice(order.total)}
        />
      )}
    />
  );
}
