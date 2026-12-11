import Link from "next/link";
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
  return (
    // Le filet dit la sorte d'un coup d'œil : bleu pour une livraison, rouge pour une réservation.
    <article className={`space-y-2 rounded-xl border-l-4 bg-surface-2 p-3 ${delivery ? "border-blue" : "border-red"} ${seen ? "opacity-60" : ""}`}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-bold">{delivery ? "Livraison à confirmer" : "Réservation"}</p>
        <p className="shrink-0 text-xs text-ink-muted">{formatDate(order.createdAt)}</p>
      </div>
      <p className="text-xs break-words text-ink-muted">
        {[order.fullName, order.reference, formatPrice(order.total)].join(" · ")}
      </p>
      <div className="flex gap-2">
        <Link
          // L'onglet de la commande (Livraisons ou Réservations), avec sa fenêtre déjà ouverte.
          href={delivery ? `/admin/livraisons?commande=${order.id}` : `/admin/commandes?type=pickup&commande=${order.id}`}
          onClick={onOpen}
          className="btn btn-secondary btn-small flex-1"
        >
          Voir
        </Link>
        {seen ? null : (
          <button type="button" className="btn btn-primary btn-small flex-1" onClick={() => acknowledge([order.id])}>
            Vu
          </button>
        )}
      </div>
    </article>
  );
}
