import Link from "next/link";
import { canAccess } from "@/features/admin/access";
import type { PhoneOrderDone as Done } from "@/features/admin/api/phoneOrderApi";
import { useAdminRole } from "@/features/admin/AdminRoleContext";
import { algiersDate, describePickupDay } from "@/lib/algiersTime";
import { formatPrice } from "@/lib/format";
import OfflineNotice from "../OfflineNotice";
import DoneCard, { Notices } from "./DoneCard";

// La commande prise par téléphone est créée (19/11) : le numéro de suivi à donner au client, ce qui l'attend, et la
// suite (voir la commande, nouvelle commande).
export default function PhoneOrderDone({ order, onNew }: { order: Done; onNew: () => void }) {
  const role = useAdminRole();
  const isReservation = order.type === "pickup";
  return (
    <DoneCard
      title={`${isReservation ? "Réservation" : "Livraison"} ${order.reference} créée${order.offline ? " hors ligne" : ""}`}
      newLabel="Nouvelle commande"
      onNew={onNew}
      links={
        // La page Commandes n'est pas pour le vendeur (lot 7).
        !order.offline && canAccess(role, "/admin/commandes") ? (
          <Link href={`/admin/commandes/${order.id}`} className="btn btn-secondary">
            Voir la commande
          </Link>
        ) : null
      }
    >
      {order.offline ? (
        <OfflineNotice reference={order.reference} />
      ) : (
        <>
          <p className="font-display text-3xl font-bold tabular-nums">{formatPrice(order.total)}</p>
          <p className="text-sm text-ink-muted">{isReservation ? "Payé au magasin." : "Payé à la réception."}</p>
        </>
      )}
      {order.reservationMode === "two_days" && order.pickupDate && order.pickupTime ? (
        <p>
          Le client passe le {describePickupDay(order.pickupDate, algiersDate(new Date())).weekday.toLowerCase()}{" "}
          {describePickupDay(order.pickupDate, algiersDate(new Date())).date} à {order.pickupTime.replace(":", "h")}.
        </p>
      ) : null}
      {order.reservationMode === "unlimited" ? (
        <p>
          Réservation illimitée : l&apos;appareil est gardé sans date limite contre une avance BaridiMob de{" "}
          <strong>{formatPrice(order.advanceAmount ?? 0)}</strong>.
        </p>
      ) : null}
      {/* Le client suit sa commande avec ce numéro et son téléphone, sur la page Suivi du site. */}
      <p className="rounded-md bg-surface-2 p-3">
        À donner au client : numéro de suivi <strong className="font-display tabular-nums">{order.reference}</strong>. Il le saisit avec
        son téléphone sur la page Suivi du site.
      </p>
      <p className="text-sm text-ink-muted">
        {isReservation ? "La commande est « Réservée »." : "La commande est « À confirmer » : elle apparaît dans Commandes."}
      </p>
      <Notices notices={order.notices} />
    </DoneCard>
  );
}
