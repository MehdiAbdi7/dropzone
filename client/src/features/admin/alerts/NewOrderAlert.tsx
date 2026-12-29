"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AlertIcon, BellIcon, CloseIcon } from "@/components/ui/icons";
import { isAudioBlocked, playNewOrderChime, subscribeAudioState, unlockAudio } from "@/lib/orderAlertSound";
import { acknowledge, keepOnly, useAcknowledged } from "./acknowledged";
import { isOrdersPage, pruneAcknowledged, shouldRingNow, unseenIds } from "./alertLogic";
import { NoticeItem, toNotices } from "./notices";
import { usePendingDeliveries, useReservedPickups } from "./usePendingDeliveries";

// Un rappel tant qu'une commande n'a pas été vue : assez espacé pour ne pas couvrir le comptoir, assez
// proche pour qu'une commande ne dorme pas.
const REPEAT_INTERVAL_MS = 30_000;
// La fenêtre de la cloche reste courte : le reste est sur la page Notifications.
const SHOWN = 4;

// Les gestes qui comptent comme une « interaction » pour le navigateur : seul un geste débloque le son.
// touchend en plus de click, car sur tablette un toucher ne déclenche pas toujours de clic.
const UNLOCK_EVENTS = ["click", "touchend", "keydown"] as const;

// L'alerte des nouvelles commandes (17/11), montée UNE fois dans la barre du haut : elle sonne sur toutes les pages,
// comme sur Niwa Food, et se range derrière une cloche avec son compteur (10/12, demande de Mehdi : les bannières
// poussaient toute la page). Deux sortes :
//  - une livraison « À confirmer » (le client attend un appel) : deux notes, répétées toutes les 30 s
//    jusqu'à ce qu'on la marque « Vu » ou qu'on ouvre la commande ;
//  - une réservation qui attend le magasin (« à voir » ou « à appeler ») : même carillon, même rappel.
// Un onglet en arrière-plan ou un téléphone verrouillé ne « voit » rien : là, l'alerte doit encore sonner.
function subscribeVisibility(listener: () => void) {
  document.addEventListener("visibilitychange", listener);
  return () => document.removeEventListener("visibilitychange", listener);
}

export default function NewOrderAlert() {
  const acknowledged = useAcknowledged();
  const deliveries = usePendingDeliveries();
  const reservations = useReservedPickups();
  // L'état du son vit dans l'AudioContext, hors de React. Côté serveur, il n'y a pas de son.
  const audioBlocked = useSyncExternalStore(subscribeAudioState, isAudioBlocked, () => false);

  // La section Commandes à l'écran : rien ne sonne ni ne se compte, et ce qui attend est marqué « Vu ».
  const visible = useSyncExternalStore(subscribeVisibility, () => document.visibilityState === "visible", () => false);
  const watching = isOrdersPage(usePathname()) && visible;

  const pendingIds = deliveries.orders.map((order) => order.id);
  const unseenDeliveries = watching ? [] : deliveries.orders.filter((order) => unseenIds([order.id], acknowledged).length > 0);
  // Des chaînes plutôt que des tableaux dans les dépendances des effets : un nouveau tableau à chaque
  // rendu relancerait l'effet, donc le minuteur de 30 s, en permanence.
  const pendingKey = pendingIds.join(",");
  // Les réservations qui attendent le magasin ET qu'on n'a pas fait taire avec « Vu » : elles sonnent comme
  // une livraison à confirmer (même carillon, même rappel de 30 s), car le client attend aussi un appel.
  const newReservations = watching ? [] : reservations.todo.filter((order) => unseenIds([order.id], acknowledged).length > 0);
  const unseenKey = [...unseenDeliveries, ...newReservations].map((order) => order.id).join(",");
  const reservedKey = reservations.orders.map((order) => order.id).join(",");

  // Gardé après avoir quitté la page : la cloche ne doit pas se rallumer pour ce qu'on vient de voir.
  useEffect(() => {
    if (!watching) return;
    const shown = [pendingKey, reservedKey].filter(Boolean).join(",");
    if (shown) acknowledge(shown.split(",").map(Number));
  }, [watching, pendingKey, reservedKey]);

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
      const target = event.target as Element;
      // Le fond assombri ferme au clic, pas à l'appui : sinon, au doigt, le clic atteindrait ce qu'il cache.
      if (box.current && !box.current.contains(target) && !target.hasAttribute("data-alert-backdrop")) setOpen(false);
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
        <>
          {/* La page s'assombrit sous la barre du haut (11/12) : le panneau se détache, quel que soit le thème. */}
          {createPortal(<div aria-hidden="true" data-alert-backdrop className="fixed inset-0 z-30 bg-black/50" onClick={() => setOpen(false)} />, document.body)}
          {/* Sur téléphone la cloche n'est pas au bord : le panneau prend la largeur de l'écran. */}
          <div
            role="region"
            aria-label="Notifications"
            className="fixed inset-x-3 top-[4.5rem] z-50 overflow-hidden rounded-2xl border border-blue bg-surface shadow-2xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-3 sm:w-96"
          >
            {/* Le tube allumé des fenêtres (27/12, demande de Mehdi). */}
            <span aria-hidden="true" className="neon-tube window-tube [--glow:var(--color-blue)]" />
            <div className="flex items-center justify-between gap-2 border-b border-line py-2 pr-2 pl-4">
              <p className="admin-title font-display text-base font-bold">Notifications</p>
              <button type="button" className="icon-btn" aria-label="Fermer les notifications" onClick={() => setOpen(false)}>
                <CloseIcon />
              </button>
            </div>
            <div className="max-h-[calc(100dvh-12rem)] space-y-2 overflow-y-auto p-3">
              {toNotices(unseenDeliveries, newReservations)
                .slice(0, SHOWN)
                .map((notice) => (
                  <NoticeItem key={notice.order.id} notice={notice} onOpen={() => setOpen(false)} />
                ))}
              {count === 0 ? (
                <div className="flex flex-col items-center gap-2 px-4 py-6 text-center">
                  <span className="grid size-14 place-items-center rounded-full bg-blue-soft text-blue-ink">
                    <BellIcon size={26} />
                  </span>
                  <p className="font-display text-base font-bold">Rien de nouveau</p>
                  <p className="text-sm text-ink-muted">Les nouvelles livraisons et réservations s&apos;affichent ici.</p>
                </div>
              ) : null}
              {audioBlocked && count > 0 ? (
                <p className="flex items-center gap-2 px-1 py-1 text-xs font-semibold">
                  <AlertIcon size={16} className="shrink-0 text-red" />
                  Son bloqué : touchez la page pour l&apos;activer.
                </p>
              ) : null}
            </div>
            {count > SHOWN ? (
              <Link href="/admin/notifications" onClick={() => setOpen(false)} className="block border-t border-line p-3 text-center text-sm font-bold text-blue-ink">
                Voir toutes les notifications ({count})
              </Link>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  );
}
