// L'étape d'une réservation avec avance, vue du magasin : « call » (le magasin doit
// encore appeler le client et lui envoyer les numéros), « advance » (les numéros sont envoyés, le magasin attend
// l'avance), « confirmed » (l'avance est reçue : la réservation est confirmée, « en cours »). null pour une
// réservation de deux jours, qui n'a pas d'avance.
export type UnlimitedStage = "call" | "advance" | "confirmed";

type ReservationInfo = {
  reservationMode?: "two_days" | "unlimited" | null;
  baridiSharedAt?: string | null;
  advancePaidAt?: string | null;
};

export function unlimitedStage(order: ReservationInfo): UnlimitedStage | null {
  if (order.reservationMode !== "unlimited") return null;
  if (order.advancePaidAt) return "confirmed";
  return order.baridiSharedAt ? "advance" : "call";
}

const LABELS: Record<UnlimitedStage, string> = {
  call: "À appeler",
  advance: "Attente de l'avance",
  confirmed: "Avance reçue",
};

export const unlimitedStageLabel = (stage: UnlimitedStage): string => LABELS[stage];

export type SentNotice = { title: string; text: string };

// Ce qui est annoncé après « Envoyer les numéros ». Sans réseau, le geste est gardé sur l'appareil : le client ne
// voit encore rien, et le message ne doit pas dire le contraire.
export function numbersSentNotice(name: string, offline: boolean): SentNotice {
  return offline
    ? { title: "Envoi en attente du réseau", text: `${name} ne voit pas encore les numéros : ils partiront quand cet appareil aura du réseau.` }
    : { title: "Numéros envoyés", text: `${name} les voit dans le suivi de sa commande. Il a 1 jour pour envoyer son reçu.` };
}

// Dans la liste des réservations : « nouvelle » ou « en cours ». Une réservation de deux jours passe en cours quand
// elle est vue (le « Vu » de l'alerte) ; une illimitée quand son avance est reçue.
// Ce qui attend une action du magasin : c'est ce que compte la pastille et ce qui fait sonner. Une réservation
// de deux jours attend qu'on la voie ; une illimitée attend l'appel (numéro BaridiMob pas encore envoyé), qu'elle
// ait été « Vue » ou non, car « Vu » fait seulement taire le son. Une fois le numéro envoyé, c'est au client de
// jouer : plus d'alerte.
export function needsAttention(order: ReservationInfo & { id: number }, acknowledged: number[]): boolean {
  const stage = unlimitedStage(order);
  return stage === null ? !acknowledged.includes(order.id) : stage === "call";
}

export function isOngoingReservation(order: ReservationInfo & { id: number }, acknowledged: number[]): boolean {
  const stage = unlimitedStage(order);
  return stage === null ? acknowledged.includes(order.id) : stage === "confirmed";
}
