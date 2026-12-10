"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AlertIcon, BellIcon } from "@/components/ui/icons";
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

// L'alerte des nouvelles commandes (17/11), montée UNE fois dans la barre du haut : elle sonne sur toutes les pages,
// comme sur Niwa Food, et se range derrière une cloche avec son compteur (10/12, demande de Mehdi : les bannières
// poussaient toute la page). Deux sortes :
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

  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, [open]);

  const count = unseenDeliveries.length + newReservations.length;
  const label = count > 0 ? `Notifications, ${count} à voir` : "Notifications";
  return (
    <div ref={box} className="relative" onKeyDown={(event) => event.key === "Escape" && setOpen(false)}>
      <button type="button" className="icon-btn" aria-label={label} title={label} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <BellIcon size={18} />
        {count > 0 ? (
          <span aria-hidden="true" className="icon-btn__badge">
            {count}
          </span>
        ) : null}
      </button>
      {/* Lu par un lecteur d'écran dès qu'une commande arrive, panneau fermé ou non. */}
      <span role="status" className="sr-only">
        {count > 0 ? label : ""}
      </span>
      {open ? (
        // Sur téléphone la cloche n'est pas au bord : le panneau prend la largeur de l'écran.
        <div
          aria-label="Notifications"
          className="fixed inset-x-3 top-[4.25rem] z-50 space-y-2 rounded-2xl border border-[var(--admin-line)] bg-surface p-2 shadow-xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-80"
        >
          {unseenDeliveries.length > 0 ? (
            <Notice
              title={`${unseenDeliveries.length} nouvelle${unseenDeliveries.length > 1 ? "s" : ""} commande${unseenDeliveries.length > 1 ? "s" : ""} à confirmer`}
              detail={unseenDeliveries.map((order) => order.reference).join(" · ")}
              href="/admin/livraisons?status=pending"
              onOpen={() => setOpen(false)}
              onSeen={() => acknowledge(unseenDeliveries.map((order) => order.id))}
            />
          ) : null}
          {newReservations.length > 0 ? (
            <Notice
              title={`${newReservations.length} nouvelle${newReservations.length > 1 ? "s" : ""} réservation${newReservations.length > 1 ? "s" : ""}`}
              detail={newReservations.map((order) => `${order.fullName} · ${order.reference}`).join(" · ")}
              href="/admin/commandes?type=pickup&status=reserved"
              onOpen={() => setOpen(false)}
              onSeen={() => acknowledge(newReservations.map((order) => order.id))}
            />
          ) : null}
          {count === 0 ? <p className="px-3 py-2 text-sm text-ink-muted">Rien de nouveau.</p> : null}
          {audioBlocked && count > 0 ? (
            <p className="flex items-center gap-2 px-3 py-1 text-xs font-semibold">
              <AlertIcon size={16} className="shrink-0 text-red" />
              Son bloqué : touchez la page pour l&apos;activer.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function Notice({ title, detail, href, onOpen, onSeen }: { title: string; detail: string; href: string; onOpen: () => void; onSeen: () => void }) {
  return (
    <div className="space-y-2 rounded-xl bg-surface-2 p-3">
      <p className="text-sm font-bold">{title}</p>
      <p className="line-clamp-2 text-xs break-words text-ink-muted">{detail}</p>
      <div className="flex gap-2">
        <Link href={href} onClick={onOpen} className="btn btn-secondary btn-small flex-1">
          Voir
        </Link>
        <button type="button" className="btn btn-primary btn-small flex-1" onClick={onSeen}>
          Vu
        </button>
      </div>
    </div>
  );
}
