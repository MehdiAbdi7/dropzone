"use client";

import { Suspense } from "react";
import { useCashTodayQuery } from "@/features/admin/api/cashApi";
import { useAdminOrdersQuery } from "@/features/admin/api/ordersApi";
import OrderWindow from "@/features/admin/orders/OrderWindow";
import { StatusBadge } from "@/features/admin/orders/OrdersTable";
import { useOrderWindow } from "@/features/admin/orders/useOrderWindow";
import { formatPrice } from "@/lib/format";
import { matchesText } from "@/lib/offline/catalogKeys";
import type { OrderType } from "@/types/api";
import { sinceOpening } from "./sinceOpening";

// L'API donne 50 commandes par page au plus : largement une journée de magasin.
const LIMIT = 50;
const time = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Algiers" });

const TITLES: Record<OrderType, string> = { in_store: "Ventes au magasin", delivery: "Livraisons", pickup: "Réservations", exchange: "Échanges" };

// Les commandes d'UN canal enregistrées depuis l'ouverture de la caisse du jour (09/12, demande de Mehdi) : chaque onglet
// n'a que sa liste (10/12). Un toucher ouvre la fiche. Elles viennent du serveur et ne sont pas gardées sur le téléphone
// (noms de clients) : sans réseau, après un rechargement, seules les saisies en attente restent (PendingList).
export default function OrdersSinceOpening({ type, q = "" }: { type: OrderType; q?: string }) {
  // `useOrderWindow` lit l'adresse : il lui faut un Suspense.
  return (
    <Suspense>
      <List type={type} q={q} />
    </Suspense>
  );
}

function List({ type, q }: { type: OrderType; q: string }) {
  const { data: cash } = useCashTodayQuery();
  const openedAt = cash?.day?.openedAt;
  const { data } = useAdminOrdersQuery({ type, sort: "newest", limit: LIMIT, page: 1 }, { skip: !openedAt, pollingInterval: 60_000 });
  const orderWindow = useOrderWindow();
  const orders = sinceOpening(data?.data ?? [], openedAt).filter((order) => matchesText(q, [String(order.reference), order.fullName, order.phone]));

  return (
    <>
      {orders.length > 0 ? (
        <section aria-label={`${TITLES[type]} depuis l'ouverture de la caisse`} className="space-y-2">
          <h2 className="text-sm font-semibold">
            {TITLES[type]} depuis l&apos;ouverture de la caisse ({orders.length}
            {orders.length === LIMIT ? " dernières" : ""})
          </h2>
          <ul className="max-h-56 space-y-2 overflow-y-auto">
            {orders.map((order) => (
              <li key={order.id}>
                {/* Deux lignes : sur un téléphone, une seule ne laissait plus de place au nom. */}
                <button type="button" onClick={() => orderWindow.open(order.id)} className="card block w-full space-y-1 p-3 text-left text-sm">
                  <span className="flex justify-between gap-3 font-semibold">
                    <span className="min-w-0 truncate">{order.fullName}</span>
                    <span className="shrink-0 tabular-nums">{formatPrice(order.total)}</span>
                  </span>
                  <span className="flex items-center justify-between gap-3 text-xs text-ink-muted">
                    <span className="tabular-nums">
                      {time(order.createdAt)} · {order.reference}
                    </span>
                    <StatusBadge type={order.type} status={order.status} reservation={order} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <OrderWindow id={orderWindow.id} onClose={orderWindow.close} />
    </>
  );
}
