"use client";

import { Suspense, useState } from "react";
import { ArrowLeftIcon, ArrowRightIcon } from "@/components/ui/icons";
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
// La fenêtre « Liste » se feuillette : des pages courtes plutôt qu'un long défilement.
const PAGE = 5;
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
  const [page, setPage] = useState(0);
  const orders = sinceOpening(data?.data ?? [], openedAt).filter((order) => matchesText(q, [String(order.reference), order.fullName, order.phone]));

  const pages = Math.max(1, Math.ceil(orders.length / PAGE));
  // Une recherche raccourcit la liste : on ne reste pas sur une page qui n'existe plus.
  const shownPage = Math.min(page, pages - 1);
  const total = orders.filter((order) => order.status !== "cancelled").reduce((sum, order) => sum + order.total, 0);

  return (
    <>
      {orders.length === 0 ? (
        <p className="text-sm text-ink-muted">
          {data ? `${TITLES[type]} : rien depuis l'ouverture de la caisse.` : "La liste du serveur demande du réseau et une caisse ouverte."}
        </p>
      ) : (
        <section aria-label={`${TITLES[type]} depuis l'ouverture de la caisse`} className="space-y-2">
          <h2 className="text-sm font-semibold">
            {TITLES[type]} depuis l&apos;ouverture de la caisse ({orders.length}
            {orders.length === LIMIT ? " dernières" : ""}) · total {formatPrice(total)}
          </h2>
          <ul className="space-y-2">
            {orders.slice(shownPage * PAGE, (shownPage + 1) * PAGE).map((order) => (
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
          {pages > 1 ? (
            <div className="flex items-center justify-center gap-3 text-sm">
              <button type="button" className="btn btn-secondary btn-small" disabled={shownPage === 0} onClick={() => setPage(shownPage - 1)} aria-label="Page précédente">
                <ArrowLeftIcon />
              </button>
              <span className="tabular-nums">
                {shownPage + 1} / {pages}
              </span>
              <button type="button" className="btn btn-secondary btn-small" disabled={shownPage === pages - 1} onClick={() => setPage(shownPage + 1)} aria-label="Page suivante">
                <ArrowRightIcon />
              </button>
            </div>
          ) : null}
        </section>
      )}
      <OrderWindow id={orderWindow.id} onClose={orderWindow.close} />
    </>
  );
}
