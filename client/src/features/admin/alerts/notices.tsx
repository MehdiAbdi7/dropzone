import Link from "next/link";
import { CheckIcon, StoreIcon, TruckIcon } from "@/components/ui/icons";
import type { AdminOrderRow } from "@/features/admin/api/ordersApi";
import { formatDate, formatPrice } from "@/lib/format";
import { acknowledge } from "./acknowledged";

// Une notification = une commande qui attend le magasin : une livraison à confirmer ou une réservation.
export type Notice = { order: AdminOrderRow; delivery: boolean };

// Les deux listes réunies, la plus récente d'abord.
export function toNotices(deliveries: AdminOrderRow[], reservations: AdminOrderRow[]): Notice[] {
  return [
    ...deliveries.map((order) => ({ order, delivery: true })),
    ...reservations.map((order) => ({ order, delivery: false })),
  ].sort((a, b) => b.order.createdAt.localeCompare(a.order.createdAt));
}

// Une notification, la même dans la fenêtre de la cloche et sur la page. `seen` : déjà marquée « Vu » sur cet
// appareil, elle s'estompe et n'a plus le bouton.
export function NoticeItem({ notice: { order, delivery }, seen = false, onOpen }: { notice: Notice; seen?: boolean; onOpen?: () => void }) {
  const tone = seen ? "muted" : delivery ? "blue" : "red";
  const Icon = delivery ? TruckIcon : StoreIcon;
  return (
    // L'icône dit la sorte d'un coup d'œil : le camion pour une livraison, le magasin pour une réservation. Toute la ligne
    // ouvre la commande (23/12) ; la coche au bout la marque « Vu ».
    <article className={`notice ${seen ? "notice-seen" : ""}`}>
      <Link
        // L'onglet de la commande (Livraisons ou Réservations), avec sa fenêtre déjà ouverte.
        href={delivery ? `/admin/livraisons?commande=${order.id}` : `/admin/commandes?type=pickup&commande=${order.id}`}
        onClick={onOpen}
        className="flex min-w-0 flex-1 items-center gap-3"
      >
        <span className="tone-icon" data-tone={tone} aria-hidden="true">
          <Icon size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">{delivery ? "Livraison à confirmer" : "Réservation à traiter"}</span>
          <span className="block truncate text-xs">
            {order.fullName} · <span className="font-semibold tabular-nums">{formatPrice(order.total)}</span>
          </span>
          <span className="block truncate text-xs text-ink-muted">
            {order.reference} · {formatDate(order.createdAt)}
          </span>
        </span>
      </Link>
      {seen ? null : (
        <button type="button" className="row-icon" aria-label={`Marquer « Vu » : ${order.reference}`} title="Marquer « Vu »" onClick={() => acknowledge([order.id])}>
          <CheckIcon size={18} />
        </button>
      )}
    </article>
  );
}
