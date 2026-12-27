import type { OrderStatus } from "@/types/api";

// Les couleurs des étapes, celles du back-office (27/12) : rouge à confirmer, bleu en préparation et en route, doré
// à la livraison. Terminé : vert. Les classes sont écrites en entier : Tailwind ne les devine pas.
export type Tone = "red" | "blue" | "amber" | "green";

export const statusTone = (status: OrderStatus): Tone => (status === "pending" ? "red" : status === "delivered" || status === "picked_up" ? "amber" : "blue");

export const TONE_BAR: Record<Tone, string> = { red: "bg-red", blue: "bg-blue", amber: "bg-amber", green: "bg-green" };
export const TONE_TEXT: Record<Tone, string> = { red: "text-red", blue: "text-blue-ink", amber: "text-amber", green: "text-green" };
export const TONE_GLOW: Record<Tone, string> = { red: "from-red/20", blue: "from-blue/20", amber: "from-amber/20", green: "from-green/20" };
export const TONE_SOLID: Record<Tone, string> = { red: "bg-red text-on-red", blue: "bg-blue text-on-brand", amber: "bg-amber text-surface", green: "bg-green text-surface" };
