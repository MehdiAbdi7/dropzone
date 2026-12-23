import { STATUS_LABELS } from "@/config/catalog";
import type { AdminOrderRow } from "@/features/admin/api/ordersApi";
import type { Tone } from "@/features/admin/ui/tone";
import { algiersDate } from "@/lib/algiersTime";
import type { OrderStatus } from "@/types/api";
import { isOngoingReservation, unlimitedStage } from "./reservationStage";

// Les colonnes des commandes (23/12) : une par étape, dans l'ordre du circuit. Une colonne porte le nom de l'étape, le même
// que dans la fenêtre et dans le suivi du client (STATUS_LABELS) ; ce qu'il reste à faire est écrit dessous.
export type BoardColumn = {
  key: string;
  label: string;
  // Ce que le magasin fait à cette étape, en une ligne.
  todo: string;
  // Ce qui s'affiche quand la colonne est vide.
  empty: string;
  tone: Tone;
  orders: AdminOrderRow[];
};

const DELIVERY: (Omit<BoardColumn, "orders" | "label"> & { key: OrderStatus })[] = [
  { key: "pending", todo: "Appeler le client", empty: "Tous les clients sont appelés.", tone: "red" },
  { key: "confirmed", todo: "Préparer le colis", empty: "Aucun colis à préparer.", tone: "blue" },
  { key: "shipped", todo: "Colis chez le livreur", empty: "Aucun colis en route.", tone: "blue" },
  { key: "delivered", todo: "Argent à encaisser", empty: "Aucun argent en attente.", tone: "amber" },
];

export function deliveryColumns(orders: AdminOrderRow[]): BoardColumn[] {
  return DELIVERY.map((column) => ({ ...column, label: STATUS_LABELS[column.key], orders: orders.filter((order) => order.status === column.key) }));
}

// Une réservation avec avance suit son avance ; une réservation de deux jours, sans avance, attend d'être vue, puis le client.
// Pour le client, les deux premières colonnes sont la même étape, « Réservée » : ici on sépare ce que le magasin doit faire
// (appeler) de ce que le client doit faire (verser l'avance). Ensuite, le même mot pour les deux : « Confirmée ».
export function reservationColumns(orders: AdminOrderRow[], acknowledged: number[]): BoardColumn[] {
  const waitingAdvance = (order: AdminOrderRow) => unlimitedStage(order) === "advance";
  const ongoing = (order: AdminOrderRow) => isOngoingReservation(order, acknowledged);
  return [
    {
      key: "call",
      label: "À appeler",
      todo: "Appeler, puis envoyer les numéros",
      empty: "Tous les clients sont appelés.",
      tone: "red",
      orders: orders.filter((order) => !ongoing(order) && !waitingAdvance(order)),
    },
    {
      key: "advance",
      label: "Avance attendue",
      todo: "Le client doit envoyer son reçu",
      empty: "Aucune avance attendue.",
      tone: "amber",
      orders: orders.filter(waitingAdvance),
    },
    {
      key: "visit",
      label: "Confirmée",
      todo: "Appareil mis de côté, le client va passer",
      empty: "Personne n'est attendu.",
      tone: "blue",
      orders: orders.filter(ongoing),
    },
  ];
}

// L'heure exacte de la commande, à Alger : « 20h27 », avec la date quand elle n'est pas du jour, « 22/12 à 14h23 » (23/12,
// demande de Mehdi, à la place de « 55 min »). `now` : l'heure de la dernière réponse du serveur ; sans elle, la date est écrite.
export function orderTime(iso: string, now: number | undefined): string {
  const instant = new Date(iso);
  const text = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fr-FR", { ...options, timeZone: "Africa/Algiers" }).format(instant);
  const time = text({ hour: "2-digit", minute: "2-digit" }).replace(":", "h");
  if (now !== undefined && algiersDate(instant) === algiersDate(new Date(now))) return time;
  return `${text({ day: "2-digit", month: "2-digit" })} à ${time}`;
}
