import type { Paper } from "@/lib/documents/documents";
import { api } from "@/lib/api";
import type { OrderStatus, ProductKind } from "@/types/api";
import { data } from "./shared";
import type { buildExchangeBody } from "../exchange/exchange";
import type { buildTradeInUpdateBody } from "../exchange/tradeInView";

// Les échanges (lot 5) : valider un échange au comptoir, lister les reprises, les mettre en vente.

export type ExchangeBody = ReturnType<typeof buildExchangeBody>;

// `difference` : ce que le client a payé en plus (positif) ou ce que le magasin lui a rendu (négatif).
export type ExchangeDone = {
  id: number;
  number: number;
  dailyNumber: number;
  reference: string;
  total: number;
  status: OrderStatus;
  difference: number;
  // Un numéro par téléphone repris (30/11 : un échange peut en reprendre plusieurs).
  tradeInIds: number[];
  notices: string[];
  // Vrai quand l'échange a été gardé sur le téléphone faute de réseau (09/12).
  offline?: boolean;
  paper?: Paper;
};

// Une reprise : le téléphone du client, au prix que le magasin lui a donné.
export type TradeInRow = {
  id: number;
  // Étape 6 : la réparation d'où vient une reprise à 0 DA (remplacement sous garantie), et si elle se démonte pour pièces.
  repairNumber: number | null;
  repairReference: string | null;
  orderId: number;
  orderNumber: number;
  orderReference: string;
  dailyNumber: number;
  businessDate: string;
  customerName: string;
  customerPhone: string;
  deviceModel: { id: number; brand: string; name: string; kind: ProductKind };
  color: string;
  price: number;
  // Ce que la remise en état a coûté (batterie neuve…) : il s'ajoute au prix d'achat de l'affaire (18/11).
  repairCost: number;
  // La fiche d'état saisie à l'échange (note, batterie, pièces, défauts, boîte, garantie, origine…).
  sheet: {
    options?: Record<string, string>;
    grade?: number | null;
    batteryHealth?: number | null;
    replacedParts?: string[];
    compatibleParts?: string[];
    defects?: string[];
    limitations?: string[];
    withBox?: boolean | null;
    details?: string | null;
    warrantyMonths?: number | null;
    origin?: string | null;
  };
  createdAt: string;
  listedAt: string | null;
  listedVariantId: number | null;
};

export type TradeInStatus = "pending" | "listed";

const exchangeApi = api.injectEndpoints({
  endpoints: (build) => ({
    // Un échange change le stock, la caisse, l'accueil, l'historique et la liste des reprises.
    createExchange: build.mutation<ExchangeDone, ExchangeBody>({
      query: (body) => ({ url: "/admin/exchanges", method: "POST", body }),
      transformResponse: data<ExchangeDone>,
      invalidatesTags: ["Orders", "Stats", "Cash", "Products", "History", "TradeIns"],
    }),
    // Les reprises à mettre en vente (par défaut) ou déjà en vente.
    tradeIns: build.query<TradeInRow[], TradeInStatus>({
      query: (status) => ({ url: "/admin/trade-ins", params: { status } }),
      transformResponse: data<TradeInRow[]>,
      providesTags: ["TradeIns"],
    }),
    // Modifier la fiche d'une reprise avant sa mise en vente : batterie remplacée, pièces, défauts, frais.
    updateTradeIn: build.mutation<{ id: number }, { id: number; body: ReturnType<typeof buildTradeInUpdateBody> }>({
      query: ({ id, body }) => ({ url: `/admin/trade-ins/${id}`, method: "PATCH", body }),
      transformResponse: data<{ id: number }>,
      invalidatesTags: ["TradeIns"],
    }),
    // Démonter une reprise à 0 DA : les pièces récupérées entrent au stock de l'atelier, la reprise disparaît.
    dismantleTradeIn: build.mutation<{ id: number; added: number }, { id: number; parts: { name: string; categoryId: number; salePrice: number; unitCost: number; quantity: number; compatible: boolean; batteryHealth: number | null }[] }>({
      query: ({ id, parts }) => ({ url: `/admin/trade-ins/${id}/dismantle`, method: "POST", body: { parts } }),
      transformResponse: data<{ id: number; added: number }>,
      invalidatesTags: ["TradeIns", "Parts"],
    }),
    // Utiliser une pièce du stock pour remettre une reprise en état : ses frais augmentent du prix d'achat de la pièce.
    useTradeInPart: build.mutation<{ id: number; repairCost: number }, { id: number; partId: number; quantity: number; replacedPart?: string }>({
      query: ({ id, ...body }) => ({ url: `/admin/trade-ins/${id}/parts`, method: "POST", body }),
      transformResponse: data<{ id: number; repairCost: number }>,
      invalidatesTags: ["TradeIns", "Parts"],
    }),
    // Mettre en vente : le prix de revente, fixé par l'admin. L'affaire entre dans la fiche du modèle.
    publishTradeIn: build.mutation<{ id: number; productId: number; variantId: number; reference: string }, { id: number; price: number }>({
      query: ({ id, price }) => ({ url: `/admin/trade-ins/${id}/publish`, method: "POST", body: { price } }),
      transformResponse: data<{ id: number; productId: number; variantId: number; reference: string }>,
      invalidatesTags: ["TradeIns", "Products", "Stats"],
    }),
  }),
});

export const {
  useCreateExchangeMutation,
  useTradeInsQuery,
  usePublishTradeInMutation,
  useUpdateTradeInMutation,
  useDismantleTradeInMutation,
  useUseTradeInPartMutation,
} = exchangeApi;
