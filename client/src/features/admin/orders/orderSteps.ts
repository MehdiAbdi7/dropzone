import { unlimitedStage, type UnlimitedStage } from "./reservationStage";
import { STATUS_LABELS } from "@/config/catalog";
import type { Tone } from "@/features/admin/ui/tone";
import type { OrderStatus, OrderType } from "@/types/api";

// Le circuit d'une commande, pour la frise de la fenêtre (Commandes). Une livraison avance de pastille
// en pastille ; un retrait n'en a que deux. Une vente au magasin n'a pas d'étapes (elle est encaissée
// sur place) : pas de frise. Annulée, Retournée et Expirée sont des sorties : pas des étapes, mais
// une pastille rouge ajoutée au bout.
export type StepState = "done" | "current" | "upcoming" | "exit";
export type OrderStep = { status: OrderStatus; label: string; state: StepState };

const named = (status: OrderStatus) => ({ status, label: STATUS_LABELS[status] });
const DELIVERY_STEPS = (["pending", "confirmed", "shipped", "delivered", "collected"] as const).map(named);
const PICKUP_STEPS = (["reserved", "picked_up"] as const).map(named);

// Une réservation avec avance (20/12) a une étape de plus : « Confirmée » une fois l'avance reçue. Elle est encore
// « réservée » pour l'API : l'étape se lit dans `confirmed`. Le client n'est « récupérée » qu'après être venu payer le reste.
export type StepOptions = { unlimited?: boolean; confirmed?: boolean };

const PICKUP_ADVANCE_STEPS = [named("reserved"), { status: "reserved" as const, label: "Confirmée" }, named("picked_up")];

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

// Où en est une commande, pour son badge dans les listes (StepBadge) : le nom de l'étape et son rang. `at: null` pour une
// sortie (annulée, retournée, expirée) ou une vente au magasin, qui n'ont pas de position dans un circuit.
export type StepPosition = { label: string; at: number | null; total: number };

export function stepPosition(type: OrderType, status: OrderStatus, options: StepOptions = {}): StepPosition {
  const steps = orderSteps(type, status, options);
  // L'étape en cours ; sinon la dernière étape finie qui porte cet état (« Récupérée »).
  const current = steps.findIndex((step) => step.state === "current");
  const at = current !== -1 ? current : steps.map((step) => step.state === "done" && step.status === status).lastIndexOf(true);
  if (at === -1 || steps[at].state === "exit") return { label: STATUS_LABELS[status], at: null, total: 0 };
  return { label: steps[at].label, at, total: steps.filter((step) => step.state !== "exit").length };
}

// La couleur d'un état (features/admin/ui/tone.ts) : rouge quand le magasin doit agir, ambre quand on attend le client ou
// l'argent du livreur, bleu quand ça avance, vert quand c'est fini.
const TONES: Record<OrderStatus, Tone> = {
  pending: "red",
  confirmed: "blue",
  shipped: "blue",
  delivered: "amber",
  collected: "green",
  reserved: "amber",
  picked_up: "green",
  cancelled: "muted",
  returned: "muted",
  expired: "muted",
};

export const orderTone = (status: OrderStatus): Tone => TONES[status];

// « À appeler » : au magasin d'agir. « Avance attendue » : au client. « Confirmée » : l'avance est reçue, il va passer.
export const STAGE_TONES: Record<UnlimitedStage, Tone> = { call: "red", advance: "amber", confirmed: "blue" };

// Le néon de la fenêtre d'une commande (30/12) : la couleur de sa colonne. Une réservation sans avance est « vue » dès qu'on
// l'ouvre, donc déjà dans « Confirmée ».
export function windowTone(order: { status: OrderStatus } & Parameters<typeof unlimitedStage>[0]): Tone {
  if (order.status !== "reserved") return orderTone(order.status);
  return STAGE_TONES[unlimitedStage(order) ?? "confirmed"];
}
