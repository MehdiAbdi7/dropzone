"use client";

import { acknowledge, useAcknowledged } from "@/features/admin/alerts/acknowledged";
import { NoticeItem, toNotices } from "@/features/admin/alerts/notices";
import { usePendingDeliveries, useReservedPickups } from "@/features/admin/alerts/usePendingDeliveries";

// Toutes les notifications (11/12) : la fenêtre de la cloche n'en montre que quatre. Ici, tout ce qui attend le
// magasin, le plus récent d'abord ; ce qui est déjà « Vu » reste, estompé, jusqu'à ce que la commande soit traitée.
export default function NotificationsPage() {
  const acknowledged = useAcknowledged();
  const deliveries = usePendingDeliveries();
  const reservations = useReservedPickups();
  // Toutes les réservations en route, pas seulement `todo` : une réservation « Vu » disparaîtrait de la page.
  const notices = toNotices(deliveries.orders, reservations.orders);
  const unseen = notices.filter(({ order }) => !acknowledged.includes(order.id));
  const loaded = deliveries.isSuccess && reservations.isSuccess;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl">Notifications</h1>
        {unseen.length > 1 ? (
          <button type="button" className="btn btn-secondary btn-small" onClick={() => acknowledge(unseen.map(({ order }) => order.id))}>
            Tout marquer « Vu »
          </button>
        ) : null}
      </div>
      {!loaded ? (
        <p className="text-ink-muted">Chargement…</p>
      ) : notices.length === 0 ? (
        <p className="card p-6 text-ink-muted">Rien de nouveau : aucune commande n&apos;attend.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {notices.map((notice) => (
            <li key={notice.order.id}>
              <NoticeItem notice={notice} seen={acknowledged.includes(notice.order.id)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
