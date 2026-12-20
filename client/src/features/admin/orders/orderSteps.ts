import { STATUS_LABELS } from "@/config/catalog";
import type { OrderStatus, OrderType } from "@/types/api";

// Le circuit d'une commande, pour la frise de la fenêtre (Commandes). Une livraison avance de pastille
// en pastille ; un retrait n'en a que deux. Une vente au magasin n'a pas d'étapes (elle est encaissée
// sur place) : pas de frise. Annulée, Retournée et Expirée sont des sorties : pas des étapes, mais
// une pastille rouge ajoutée au bout.
export type StepState = "done" | "current" | "upcoming" | "exit";
export type OrderStep = { status: OrderStatus; label: string; state: StepState };

const DELIVERY_STEPS: { status: OrderStatus; label: string }[] = [
  { status: "pending", label: "À confirmer" },
  { status: "confirmed", label: "En préparation" },
  { status: "shipped", label: "Expédiée" },
  { status: "delivered", label: "Livrée" },
  { status: "collected", label: "Encaissée" },
];

const PICKUP_STEPS: { status: OrderStatus; label: string }[] = [
  { status: "reserved", label: "Réservée" },
  { status: "picked_up", label: "Récupérée" },
];

// Une réservation avec avance (20/12) a une étape de plus : « Confirmée » une fois l'avance reçue. Elle est encore
// « réservée » pour l'API : l'étape se lit dans `confirmed`. Le client n'est « récupérée » qu'après être venu payer le reste.
export type StepOptions = { unlimited?: boolean; confirmed?: boolean };

const PICKUP_ADVANCE_STEPS: { status: OrderStatus; label: string }[] = [
  { status: "reserved", label: "Réservée" },
  { status: "reserved", label: "Confirmée" },
  { status: "picked_up", label: "Récupérée" },
];

export function orderSteps(type: OrderType, status: OrderStatus, options: StepOptions = {}): OrderStep[] {
  const advance = type === "pickup" && options.unlimited === true;
  const base = type === "delivery" ? DELIVERY_STEPS : type === "pickup" ? (advance ? PICKUP_ADVANCE_STEPS : PICKUP_STEPS) : [];
  const first = base.findIndex((step) => step.status === status);
  const at = advance && status === "reserved" && options.confirmed ? first + 1 : first;

  // Une sortie : on ne sait pas de quelle étape la commande est partie (une annulation peut venir de
  // « À confirmer » comme d'« Expédiée »), donc toutes les étapes restent grises.
  if (at === -1) {
    if (base.length === 0) return [];
    return [...base.map((step) => ({ ...step, state: "upcoming" as const })), { status, label: STATUS_LABELS[status], state: "exit" as const }];
  }

  const last = base.length - 1;
  return base.map((step, index) => ({
    ...step,
    // La dernière étape, une fois atteinte, est finie : rien ne vient après (pas de « en cours »).
    state: index < at || (index === at && at === last) ? "done" : index === at ? "current" : "upcoming",
  }));
}

// La pastille sur laquelle la fenêtre s'ouvre : l'étape en cours, la dernière si tout est fini, la
// sortie si la commande est sortie du circuit.
export function initialStep(steps: OrderStep[]): number {
  const current = steps.findIndex((step) => step.state === "current" || step.state === "exit");
  return current === -1 ? steps.length - 1 : current;
}

// Le badge placé devant une commande dans le tableau : où elle en est, d'un coup d'œil. « 3/5 ·
// Expédiée » pour une étape du circuit ; le nom seul pour une sortie (annulée, retournée, expirée) ou
// une vente au magasin, qui n'ont pas de position.
export function stepBadge(type: OrderType, status: OrderStatus, options: StepOptions = {}): string {
  const steps = orderSteps(type, status, options);
  // L'étape en cours ; sinon la dernière étape finie qui porte cet état (« Récupérée »).
  const current = steps.findIndex((step) => step.state === "current");
  const at = current !== -1 ? current : steps.map((step) => step.state === "done" && step.status === status).lastIndexOf(true);
  if (at === -1 || steps[at].state === "exit") return STATUS_LABELS[status];
  const total = steps.filter((step) => step.state !== "exit").length;
  return `${at + 1}/${total} · ${steps[at].label}`;
}
