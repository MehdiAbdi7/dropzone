"use client";

import Link from "next/link";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { AlertIcon } from "@/components/ui/icons";
import { isAudioBlocked, playNewOrderChime, subscribeAudioState, unlockAudio } from "@/lib/orderAlertSound";
import { acknowledge, keepOnly, useAcknowledged } from "./acknowledged";
import { pruneAcknowledged, shouldRingNow, unseenIds } from "./alertLogic";
import { usePendingDeliveries, useReservedPickups } from "./usePendingDeliveries";

// Un rappel tant qu'une commande n'a pas été vue : assez espacé pour ne pas couvrir le comptoir, assez
// proche pour qu'une commande ne dorme pas.
const REPEAT_INTERVAL_MS = 30_000;

// Les gestes qui comptent comme une « interaction » pour le navigateur : seul un geste débloque le son.
// touchend en plus de click, car sur tablette un toucher ne déclenche pas toujours de clic.
const UNLOCK_EVENTS = ["click", "touchend", "keydown"] as const;

// L'alerte des nouvelles commandes (17/11), montée UNE fois dans le layout du back-office : elle sonne
// et s'affiche sur toutes les pages, comme sur Niwa Food. Deux sortes :
//  - une livraison « À confirmer » (le client attend un appel) : deux notes, répétées toutes les 30 s
//    jusqu'à ce qu'on la marque « Vu » ou qu'on ouvre la commande ;
//  - une réservation qui attend le magasin (« à voir » ou « à appeler ») : même carillon, même rappel.
export default function NewOrderAlert() {
  const acknowledged = useAcknowledged();
  const deliveries = usePendingDeliveries();
  const reservations = useReservedPickups();
  // L'état du son vit dans l'AudioContext, hors de React. Côté serveur, il n'y a pas de son.
  const audioBlocked = useSyncExternalStore(subscribeAudioState, isAudioBlocked, () => false);

  const pendingIds = deliveries.orders.map((order) => order.id);
  const unseenDeliveries = deliveries.orders.filter((order) => unseenIds([order.id], acknowledged).length > 0);
  // Des chaînes plutôt que des tableaux dans les dépendances des effets : un nouveau tableau à chaque
  // rendu relancerait l'effet, donc le minuteur de 30 s, en permanence.
  const pendingKey = pendingIds.join(",");
  // Les réservations qui attendent le magasin ET qu'on n'a pas fait taire avec « Vu » : elles sonnent comme
  // une livraison à confirmer (même carillon, même rappel de 30 s), car le client attend aussi un appel.
  const newReservations = reservations.todo.filter((order) => unseenIds([order.id], acknowledged).length > 0);
  const unseenKey = [...unseenDeliveries, ...newReservations].map((order) => order.id).join(",");
  const reservedKey = reservations.orders.map((order) => order.id).join(",");

  // Le navigateur n'ouvre le son que pendant un geste : on écoute les gestes, n'importe où. Toujours
  // actif, car sur iPhone l'état peut être « running » alors que la sortie n'est pas encore ouverte.
  useEffect(() => {
    UNLOCK_EVENTS.forEach((type) => window.addEventListener(type, unlockAudio, { passive: true }));
    return () => UNLOCK_EVENTS.forEach((type) => window.removeEventListener(type, unlockAudio));
  }, []);

  // Oublie les « Vu » des commandes sorties de l'attente (confirmées, annulées, récupérées…) : elles n'y
  // reviendront pas, et la liste ne doit pas grossir sans fin.
  useEffect(() => {
    if (!deliveries.isSuccess || !reservations.isSuccess) return;
    const live = [...(pendingKey ? pendingKey.split(",") : []), ...(reservedKey ? reservedKey.split(",") : [])].map(Number);
    keepOnly(pruneAcknowledged(acknowledged, live));
  }, [deliveries.isSuccess, reservations.isSuccess, pendingKey, reservedKey, acknowledged]);

  // Ce que l'effet précédent a vu : distingue une VRAIE nouvelle commande (sonner tout de suite) d'un
  // simple nouveau rendu.
  const lastRun = useRef<{ ids: Set<number>; audioBlocked: boolean } | null>(null);
  useEffect(() => {
    // Rien avant d'avoir reçu les deux listes : sinon une page sans données sonnerait à tort, ou deux fois.
    if (!deliveries.isSuccess || !reservations.isSuccess) return;
    const ids = unseenKey ? unseenKey.split(",").map(Number) : [];
    const previous = lastRun.current;
    lastRun.current = { ids: new Set(ids), audioBlocked };
    if (ids.length === 0) return;

    if (shouldRingNow({ previous: previous?.ids ?? null, unseen: ids, wasBlocked: previous?.audioBlocked ?? false, blocked: audioBlocked })) {
      playNewOrderChime();
    }
    const timer = window.setInterval(playNewOrderChime, REPEAT_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [deliveries.isSuccess, reservations.isSuccess, unseenKey, audioBlocked]);

  // Le message « son bloqué » ne sert qu'à une commande en attente : sans commande, il n'y a rien à entendre.
  const waiting = unseenDeliveries.length > 0 || newReservations.length > 0;
  if (!waiting) return null;

  const count = unseenDeliveries.length;
  return (
    // Des pastilles flottantes (10/12, demande de Mehdi : les grandes bannières poussaient toute la page). Elles ne
    // prennent aucune place : au milieu de la barre du haut sur PC, juste dessous sur téléphone.
    <div className="fixed inset-x-3 top-[4.25rem] z-40 flex flex-col gap-1.5 lg:inset-x-auto lg:top-3 lg:left-[calc(50%+8rem)] lg:w-96 lg:-translate-x-1/2">
      {count > 0 ? (
        <Pill
          role="alert"
          title={`${count} nouvelle${count > 1 ? "s" : ""} commande${count > 1 ? "s" : ""} à confirmer`}
          detail={unseenDeliveries.map((order) => order.reference).join(" · ")}
          href="/admin/livraisons?status=pending"
          onSeen={() => acknowledge(unseenDeliveries.map((order) => order.id))}
        />
      ) : null}
      {newReservations.length > 0 ? (
        <Pill
          role="status"
          title={`${newReservations.length} nouvelle${newReservations.length > 1 ? "s" : ""} réservation${newReservations.length > 1 ? "s" : ""}`}
          detail={newReservations.map((order) => `${order.fullName} · ${order.reference}`).join(" · ")}
          href="/admin/commandes?type=pickup&status=reserved"
          onSeen={() => acknowledge(newReservations.map((order) => order.id))}
        />
      ) : null}
      {audioBlocked ? (
        <p role="status" className="card self-center rounded-full px-3 py-1 text-xs font-semibold shadow-lg">
          Son bloqué : touchez la page pour l&apos;activer.
        </p>
      ) : null}
    </div>
  );
}

function Pill({ role, title, detail, href, onSeen }: { role: "alert" | "status"; title: string; detail: string; href: string; onSeen: () => void }) {
  return (
    <div role={role} className="card flex items-center gap-2 !border-blue py-1 pr-1 pl-3 shadow-lg">
      <AlertIcon size={18} className="shrink-0 text-blue-ink" />
      <p className="min-w-0 flex-1 truncate text-xs font-bold" title={detail}>
        {title}
      </p>
      <Link href={href} className="btn btn-secondary btn-small !min-h-8 !px-3 !text-xs">
        Voir
      </Link>
      <button type="button" className="btn btn-primary btn-small !min-h-8 !px-3 !text-xs" onClick={onSeen}>
        Vu
      </button>
    </div>
  );
}
