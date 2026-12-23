"use client";

import { BellIcon, CheckIcon } from "@/components/ui/icons";
import { acknowledge, useAcknowledged } from "@/features/admin/alerts/acknowledged";
import { NoticeItem, toNotices } from "@/features/admin/alerts/notices";
import { HeadButton, PageActions } from "@/features/admin/PageSlots";
import EmptyState from "@/features/admin/ui/EmptyState";
import Loading from "@/features/admin/ui/Loading";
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
      {unseen.length > 1 ? (
        <PageActions>
          <HeadButton icon={CheckIcon} label="Tout marquer « Vu »" onClick={() => acknowledge(unseen.map(({ order }) => order.id))} />
        </PageActions>
      ) : null}
      {!loaded ? (
        <Loading />
      ) : notices.length === 0 ? (
        <EmptyState icon={BellIcon} title="Rien de nouveau" text="Une commande à confirmer ou une réservation s'affichera ici." />
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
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
