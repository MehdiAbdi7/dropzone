"use client";

import Link from "next/link";
import { useAdminOrdersQuery } from "@/features/admin/api/ordersApi";
import { algiersDate } from "@/lib/algiersTime";
import { formatPrice } from "@/lib/format";
import { useNow } from "@/lib/useNow";
import { DashboardList } from "./DashboardCard";
import { todaysPickups } from "./dashboardRules";

// Les réservations attendues aujourd'hui : le même bloc pour le vendeur et le responsable commande.
export default function PickupsList() {
  const now = useNow();
  const query = useAdminOrdersQuery({ type: "pickup", status: "reserved", page: 1, limit: 50 }, { pollingInterval: 60_000 });
  const pickups = now ? todaysPickups(query.data?.data ?? [], algiersDate(now)) : [];

  return (
    <DashboardList
      title="Réservations attendues aujourd'hui"
      query={query}
      items={pickups}
      empty="Aucune réservation aujourd'hui."
      href="/admin/commandes"
      linkLabel="Les commandes"
      render={(order) => (
        <li key={order.id}>
          <Link href={`/admin/commandes/${order.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2 hover:text-blue-ink">
            <span>
              <span className="font-display font-bold tabular-nums">{order.pickupTime?.replace(":", "h")}</span> {order.fullName}{" "}
              <span className="text-ink-muted">· n° {order.dailyNumber}</span>
            </span>
            <span className="font-semibold tabular-nums">{formatPrice(order.total)}</span>
          </Link>
        </li>
      )}
    />
  );
}
