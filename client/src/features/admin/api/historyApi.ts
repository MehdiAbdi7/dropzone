import { api } from "@/lib/api";
import type { ReturnedDevice } from "@/lib/tradeIn";
import type { OrderStatus, OrderType, PaymentMethod } from "@/types/api";
import { data } from "./shared";

// L'historique d'une période (15/11, lot 2) : l'argent à sa date d'encaissement, les ventes et le
// bénéfice à la date de la vente, les caisses, les commandes et les modifications.

export type MovementKind = "sale" | "pickup" | "delivery" | "exchange" | "correction" | "return_fee" | "repair";

// Un canal de l'historique : un type de commande, ou « repair » (les réparations rendues, atelier étape 3).
export type HistoryChannelType = OrderType | "repair";

// Une réparation rendue de la période : ce que le client a payé, ce que les pièces ont coûté, le bénéfice.
export type HistoryRepair = {
  id: number;
  number: number;
  reference: string;
  fullName: string;
  phone: string;
  deviceName: string;
  underWarranty: boolean;
  // Étape 6 : rendue par un remplacement (le montant payé peut être négatif : le magasin a rendu de l'argent).
  replacement: boolean;
  returnedOn: string;
  paidAmount: number;
  partsCost: number;
  profit: number;
  payMethod: PaymentMethod | null;
};

export type HistoryDay = {
  date: string;
  collected: number;
  byMethod: Record<PaymentMethod, number>;
  // La caisse de ce jour-là, si elle a été ouverte ; gap : compté − attendu (négatif = il manque).
  cashDay: { openingFloat: number; countedCash: number | null; gap: number | null; closed: boolean } | null;
};

export type HistoryOrder = {
  id: number;
  number: number;
  dailyNumber: number;
  reference: string;
  businessDate: string;
  type: OrderType;
  status: OrderStatus;
  fullName: string;
  phone: string;
  total: number;
  // Les frais de livraison compris dans `total` (23/12) ; absent d'une réponse gardée d'avant.
  shippingFee?: number;
  paid: number;
  cashedOn: string[];
  // Le jour de la vente (premier paiement) ; null tant que rien n'est encaissé.
  saleDate: string | null;
  // L'instant du premier encaissement (16/12), pour ranger les ventes d'une journée par heure ; absent d'une réponse gardée
  // d'avant.
  saleAt?: string | null;
  // null : pas encore vendue, ou prix d'achat inconnu sur une ligne.
  profit: number | null;
  // La réduction accordée sur la commande (lot 3) : 0 sans prix catalogue connu.
  discount: number;
  // Les moyens de paiement utilisés, une fois chacun (06/12) ; vide tant que rien n'est payé.
  methods: PaymentMethod[];
  // Ce que chaque moyen a rapporté (06/12), net des corrections.
  payments: { method: PaymentMethod; amount: number }[];
  // Ce qui a été vendu (06/12) : la feuille l'écrit à la place du nom du client.
  // Le détail de l'appareil (16/12) : absent d'une réponse gardée d'avant.
  products: {
    name: string;
    options: Record<string, string> | null;
    quantity: number;
    gift: boolean;
    reference?: string;
    condition?: "new" | "refurbished";
    serialNumber?: string | null;
    batteryHealth?: number | null;
  }[];
  // Où vit le client : une livraison seulement (16/12).
  wilaya?: string | null;
  commune?: string | null;
  // Ce que le client a rendu dans un échange (14/12) ; absent d'une réponse gardée d'avant.
  tradeIns?: ReturnedDevice[];
  reservationMode: "two_days" | "unlimited" | null;
  advanceAmount: number | null;
};

export type HistoryChannel = {
  collected: number;
  salesCount: number;
  // Le chiffre d'affaires des ventes, frais de livraison exclus (06/12).
  revenue: number;
  profit: number;
  unknownCostSales: number;
  discount: number;
  // Ce que DropZone a payé pour des colis retournés : déjà retranché de `collected` et de `profit`.
  returnFees: number;
};

export type History = {
  from: string;
  to: string;
  totals: {
    collected: number;
    byMethod: Record<PaymentMethod, number>;
    byKind: Record<MovementKind, number>;
    salesCount: number;
    revenue: number;
    profit: number;
    unknownCostSales: number;
    // Les réductions accordées sur les ventes de la période (lot 3).
    discount: number;
    returnFees: number;
    // La perte des reprises démontées (14/12), déjà retranchée du bénéfice. Absente sans le code.
    dismantleLoss?: number;
  };
  // Ce que chaque canal rapporte sur la période, quel que soit l'onglet choisi (17/11, lot 4).
  channels: Record<HistoryChannelType, HistoryChannel>;
  days: HistoryDay[];
  orders: HistoryOrder[];
  ordersTruncated: boolean;
  // Les réparations rendues de la période, sous le Total et sous l'onglet « Réparations ».
  repairs: HistoryRepair[];
  changes: {
    id: number;
    createdAt: string;
    kind: "edited" | "deleted";
    orderNumber: number;
    // Une réparation rendue supprimée : son numéro R-…, sans commande.
    repairNumber: number | null;
    // Le numéro tel qu'on le lit ; null pour une trace d'avant dont la commande a disparu.
    reference: string | null;
    orderId: number | null;
    summary: string;
    userName: string | null;
  }[];
};

// `full` : toute la liste, sans la coupe à 500 (la feuille imprimée, 06/12).
export type HistoryParams = { from: string; to: string; type?: HistoryChannelType; q?: string; full?: "true" };

const historyApi = api.injectEndpoints({
  endpoints: (build) => ({
    history: build.query<History, HistoryParams>({
      query: (params) => ({ url: "/admin/history", params }),
      transformResponse: data<History>,
      providesTags: ["History"],
    }),
    // Le compte Magasin (16/12) : les ventes faites au magasin aujourd'hui, sans total.
    todaySales: build.query<{ date: string; orders: HistoryOrder[]; repairs: HistoryRepair[] }, void>({
      query: () => ({ url: "/admin/sales/today" }),
      transformResponse: data<{ date: string; orders: HistoryOrder[]; repairs: HistoryRepair[] }>,
      providesTags: ["History"],
    }),
  }),
});

export const { useHistoryQuery, useLazyHistoryQuery, useTodaySalesQuery } = historyApi;
