import { CallIcon, UserIcon } from "@/components/ui/icons";
import type { RepairRow } from "@/features/admin/api/repairsApi";
import OfflineBadge from "@/features/admin/OfflineBadge";
import { orderTime } from "@/features/admin/orders/boardColumns";
import { formatDate, formatPrice } from "@/lib/format";
import { REPAIR_STATUS_LABELS } from "./repairsView";

// Le prix d'une fiche : « Sous garantie », ou le devis quand il existe.
const priceText = (repair: RepairRow) => (repair.underWarranty ? "Sous garantie" : repair.total > 0 ? formatPrice(repair.total) : "Devis à fixer");

// La carte d'une fiche dans le tableau par étapes, comme celle d'une commande (OrderCard) : l'appareil d'abord, puis le client.
export default function RepairCard({
  repair,
  now,
  showMoney,
  onOpen,
}: {
  repair: RepairRow;
  now: number | undefined;
  // Faux pour un rôle dont les réponses n'ont pas l'argent du client.
  showMoney: boolean;
  onOpen: (id: number) => void;
}) {
  return (
    <button type="button" className="board-card" onClick={() => onOpen(repair.id)}>
      <span className="text-[0.9375rem] leading-snug font-bold">{repair.deviceName}</span>
      {repair.status === "to_return" ? (
        <span className="tone-pill self-start" data-tone="red">
          {REPAIR_STATUS_LABELS.to_return}
        </span>
      ) : null}
      <span className="board-line">
        <UserIcon size={15} />
        <span className="truncate">{repair.fullName}</span>
      </span>
      <span className="board-line">
        <CallIcon size={15} />
        <span className="tabular-nums">{repair.phone}</span>
        <time dateTime={repair.createdAt} title={`Déposé le ${formatDate(repair.createdAt)}`} className="ml-auto shrink-0 text-xs tabular-nums">
          {orderTime(repair.createdAt, now)}
        </time>
      </span>
      <span className="board-foot">
        <span className="min-w-0">
          {repair.reference}
          <OfflineBadge syncedAt={repair.offlineSyncedAt} soldAt={repair.createdAt} />
        </span>
        {showMoney ? <span className="board-price">{priceText(repair)}</span> : null}
      </span>
    </button>
  );
}
