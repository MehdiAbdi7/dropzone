import type { HistoryChannelType } from "@/features/admin/api/historyApi";

// Les noms des canaux de l'historique (onglets, répartition, feuille imprimée) : ce que chaque canal rapporte au gérant.
export const CHANNEL_LABELS: Record<HistoryChannelType, string> = {
  in_store: "Magasin",
  delivery: "Livraisons",
  pickup: "Réservations",
  exchange: "Échanges",
  repair: "Réparations",
};
export const CHANNEL_ORDER: HistoryChannelType[] = ["in_store", "delivery", "pickup", "exchange", "repair"];
