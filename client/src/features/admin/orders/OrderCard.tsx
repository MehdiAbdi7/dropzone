import { CalendarIcon, CallIcon, RouteIcon, WalletIcon } from "@/components/ui/icons";
import type { AdminOrderRow } from "@/features/admin/api/ordersApi";
import OfflineBadge from "@/features/admin/OfflineBadge";
import { formatDate, formatPrice } from "@/lib/format";
import { pickupLabel } from "@/lib/pickupLabel";
import { orderTime } from "./boardColumns";

// La carte d'une commande dans le tableau par étapes (StepBoard). `now` : l'heure de la dernière réponse du serveur, elle dit
// quelles commandes sont d'aujourd'hui.
export default function OrderCard({ order, now, onOpen }: { order: AdminOrderRow; now: number | undefined; onOpen: (id: number) => void }) {
  return (
    <button type="button" className="board-card" onClick={() => onOpen(order.id)}>
      <span className="text-[0.9375rem] leading-snug font-bold">{order.fullName}</span>
      <span className="board-line">
        <Reception order={order} />
      </span>
      <span className="board-line">
        <CallIcon size={15} />
        <span className="tabular-nums">{order.phone}</span>
        <time dateTime={order.createdAt} title={`Passée le ${formatDate(order.createdAt)}`} className="ml-auto shrink-0 text-xs tabular-nums">
          {orderTime(order.createdAt, now)}
        </time>
      </span>
      <span className="board-foot">
        <span className="min-w-0">
          {order.reference}
          <OfflineBadge syncedAt={order.offlineSyncedAt} soldAt={order.createdAt} />
        </span>
        <span className="board-price">{formatPrice(order.total)}</span>
      </span>
    </button>
  );
}

// Ce qui distingue une commande d'une autre à son étape : la wilaya, l'avance ou l'heure du passage.
function Reception({ order }: { order: AdminOrderRow }) {
  if (order.type === "delivery") {
    return (
      <>
        <RouteIcon size={15} />
        <span className="truncate">{order.wilaya ?? "Wilaya à préciser"}</span>
      </>
    );
  }
  if (order.reservationMode === "unlimited") {
    return (
      <>
        <WalletIcon size={15} />
        <span className="truncate">Avance {formatPrice(order.advanceAmount ?? 0)}</span>
      </>
    );
  }
  return (
    <>
      <CalendarIcon size={15} />
      <span className="truncate">{order.pickupDate && order.pickupTime ? pickupLabel(order.pickupDate.slice(0, 10), order.pickupTime) : "Passage à fixer"}</span>
    </>
  );
}
