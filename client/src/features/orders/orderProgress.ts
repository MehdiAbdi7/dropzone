import { STATUS_LABELS, STATUS_STEPS } from "@/config/catalog";
import type { OrderDetail, OrderStatus } from "@/types/api";
import { pickupSteps } from "./pickupSteps";

// Où en est la commande, vue par le client (suivi invité et espace client), sans React ni dessin : testé à part.
//  - en cours : les étapes finies, l'étape actuelle, celles à venir ;
//  - terminée : livrée (puis encaissée par le magasin : rien ne change pour le client) ou récupérée ;
//  - arrêtée : annulée, expirée ou retournée, un message à la place des étapes.
export type StepState = "done" | "current" | "upcoming";
export type ProgressStep = { status: OrderStatus; title: string; text: string; state: StepState };
export type OrderProgress =
  | { kind: "ongoing"; steps: ProgressStep[] }
  | { kind: "finished"; title: string; steps: ProgressStep[] }
  | { kind: "stopped"; message: string };

type Order = Pick<OrderDetail, "type" | "status" | "reservationMode"> & Partial<Pick<OrderDetail, "advancePaidAt">>;

const STOPPED: Partial<Record<OrderStatus, string>> = {
  cancelled: "Cette commande a été annulée.",
  expired: "Réservation expirée : l'appareil a été remis en vente.",
  returned: "Colis retourné au magasin : cette commande n'a pas été livrée.",
};

export const isFinished = (status: OrderStatus) => status === "delivered" || status === "collected" || status === "picked_up";

export function orderProgress(order: Order): OrderProgress {
  const message = STOPPED[order.status];
  if (message) return { kind: "stopped", message };

  const pickup = order.type === "pickup";
  const source = pickup ? pickupSteps(order.reservationMode) : STATUS_STEPS;
  const finished = isFinished(order.status);
  // Une réservation avec avance a une étape de plus (21/12) : « Confirmée » une fois l'avance reçue. Pour l'API elle
  // reste « réservée » : on la lit dans advancePaidAt.
  const withAdvance = pickup && order.reservationMode === "unlimited";
  const list: { status: OrderStatus; text: string; title?: string }[] = withAdvance
    ? [source[0], { status: "reserved", title: "Confirmée", text: "Avance reçue : l'appareil est gardé à votre nom, vous réglez le reste au magasin." }, ...source.slice(1)]
    : source;
  const base = list.findIndex((step) => step.status === order.status);
  const reached = withAdvance && order.status === "reserved" && order.advancePaidAt ? base + 1 : base;
  const steps = list.map((step, index): ProgressStep => ({
    status: step.status,
    title: step.title ?? STATUS_LABELS[step.status],
    text: step.text,
    state: finished || index < reached ? "done" : index === reached ? "current" : "upcoming",
  }));

  if (!finished) return { kind: "ongoing", steps };
  return { kind: "finished", title: `Commande terminée : ${pickup ? "récupérée" : "livrée"} et payée`, steps };
}

type Payment = Pick<OrderDetail, "type" | "status" | "reservationMode" | "advanceAmount" | "advancePaidAt">;

// La réservation illimitée se paye en deux fois : l'avance par BaridiMob, puis le reste au magasin le jour où le
// client vient (04/12, précision de Mehdi). La réservation limitée se paye entièrement au magasin : null, comme une
// livraison, une commande arrêtée, ou un appareil récupéré sans qu'aucune avance ait été reçue.
export function advanceSplit(order: Payment & Pick<OrderDetail, "total">) {
  if (!hasAdvance(order)) return null;
  const advance = order.advanceAmount ?? 0;
  const finished = isFinished(order.status);
  return {
    advanceLabel: finished ? "Avance payée" : order.advancePaidAt ? "Avance reçue" : "Avance à verser",
    advance,
    restLabel: finished ? "Reste payé au magasin" : "Reste à payer au magasin le jour de votre venue",
    rest: order.total - advance,
  };
}

function hasAdvance(order: Payment): boolean {
  if (order.type !== "pickup" || order.reservationMode !== "unlimited" || !order.advanceAmount || STOPPED[order.status]) return false;
  return !isFinished(order.status) || Boolean(order.advancePaidAt);
}

export function totalLabel(order: Payment): string {
  if (STOPPED[order.status]) return "Total de la commande";
  const finished = isFinished(order.status);
  if (hasAdvance(order)) return finished ? "Total payé" : "Total de la commande";
  return `Total ${finished ? "payé" : "à payer"} ${order.type === "pickup" ? "au magasin" : "à la livraison"}`;
}

// Les points par où passe le serpent, en pourcentages de son cadre : chaque étape au milieu de sa colonne, une fois
// en haut, une fois en bas.
export function snakePoints(count: number): { x: number; y: number }[] {
  return Array.from({ length: count }, (_, index) => ({ x: ((index + 0.5) * 100) / count, y: index % 2 === 0 ? 30 : 70 }));
}
