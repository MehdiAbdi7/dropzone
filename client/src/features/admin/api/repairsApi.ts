import { api } from "@/lib/api";
import type { PaymentMethod } from "@/types/api";
import type { RepairStatus } from "../repairs/repairsView";
import type { buildReplaceBody } from "../repairs/replaceRules";
import { data } from "./shared";

// Les fiches de réparation de l'atelier (18/11, étape 2) : la liste, la création, les pièces d'une fiche, les étapes.
// Réservé à l'admin (aucune route dans la table des droits) jusqu'à l'étape 5.

export type { RepairStatus };

export type RepairRow = {
  id: number;
  number: number;
  reference: string;
  status: RepairStatus;
  fullName: string;
  phone: string;
  deviceName: string;
  underWarranty: boolean;
  createdAt: string;
  // Quand le serveur a reçu une fiche créée sans réseau (09/12) ; null pour une fiche créée en ligne.
  offlineSyncedAt: string | null;
  partsCount: number;
  // Le devis a été refusé : le total ne compte que les frais de diagnostic.
  refused: boolean;
  total: number;
  // Vrai seulement pour la réponse fictive d'une fiche gardée sur le téléphone faute de réseau (id 0).
  offline?: boolean;
};

export type RepairLine = {
  id: number;
  partId: number;
  name: string;
  quantity: number;
  // Copiés de la pièce quand elle a été ajoutée : changer la pièce ensuite ne les change pas.
  unitCost: number;
  unitPrice: number;
  // La pièce est déjà sortie du stock.
  consumed: boolean;
};

export type RepairDetail = RepairRow & {
  email?: string | null;
  deviceColor: string | null;
  deviceState: string | null;
  issue: string;
  accessories: string | null;
  laborPrice: number | null;
  note: string | null;
  warrantyEndsAt: string | null;
  warrantyForcedOff: boolean;
  originOrderNumber: number | null;
  originOrderReference: string | null;
  // Étape 6 : le numéro de la commande de remplacement (null : la fiche n'a pas été remplacée).
  replacementOrderNumber: number | null;
  replacementOrderReference: string | null;
  // L'article d'origine, pour annoncer la différence d'un remplacement ; `unitPrice` (le prix payé) manque pour le technicien.
  origin: { unitPrice?: number; productId: number | null; storage: string | null } | null;
  // Ce que le client doit encore au Rendu (0 une fois rendu, ou sous garantie).
  amountDue: number;
  // Après le Rendu : ce qu'il a payé, avec quel moyen, le jour, et ce que les pièces ont coûté (admin seulement).
  paidAmount: number | null;
  payMethod: PaymentMethod | null;
  returnedOn: string | null;
  partsCost: number | null;
  parts: RepairLine[];
  events: { status: RepairStatus; createdAt: string; userId: number | null }[];
  nextStatuses: RepairStatus[];
};

// Ce que le serveur répond à un remplacement : la fiche rendue, la différence payée (négative : rendue au client) et
// les numéros utiles. `costKnown` faux : le prix d'achat de l'appareil donné manquait, le bénéfice est sous-évalué.
export type ReplaceDone = {
  repair: RepairDetail;
  difference: number;
  costKnown: boolean;
  orderNumber: number;
  orderReference: string;
  tradeInId: number;
  notices: string[];
};

export type RepairCounts = Record<"open" | "new" | "ongoing" | RepairStatus, number>;

export type WarrantyHit = {
  itemId: number;
  orderNumber: number;
  orderReference: string;
  soldOn: string;
  name: string;
  warrantyMonths: number;
  warrantyEndsAt: string;
  underWarranty: boolean;
};

export type RepairBody = {
  fullName: string;
  phone: string;
  email?: string;
  deviceName: string;
  deviceColor?: string;
  deviceState?: string;
  issue: string;
  accessories?: string;
  laborPrice?: number;
  originItemId?: number;
  forceOutOfWarranty?: boolean;
};

export type RepairPatchBody = Partial<Omit<RepairBody, "laborPrice" | "originItemId" | "forceOutOfWarranty">> & {
  // null : on efface la main-d'œuvre.
  laborPrice?: number | null;
  note?: string;
};

// « new » et « ongoing » : les deux onglets de la page ; les autres étapes restent utilisables (Historique, tests).
// « today » : les fiches rendues aujourd'hui (12/12), pour rouvrir le ticket du client.
export type RepairStage = "open" | "new" | "ongoing" | "today" | RepairStatus;

const repairsApi = api.injectEndpoints({
  endpoints: (build) => ({
    repairs: build.query<RepairRow[], { stage: RepairStage; q: string }>({
      query: (params) => ({ url: "/admin/repairs", params }),
      transformResponse: data<RepairRow[]>,
      providesTags: ["Repairs"],
    }),
    repairCounts: build.query<RepairCounts, void>({
      query: () => "/admin/repairs/counts",
      transformResponse: data<RepairCounts>,
      providesTags: ["Repairs"],
    }),
    repair: build.query<RepairDetail, number>({
      query: (id) => `/admin/repairs/${id}`,
      transformResponse: data<RepairDetail>,
      providesTags: ["Repairs"],
    }),
    // L'article vendu par DropZone, retrouvé par le téléphone du client ou le numéro de la commande.
    warrantySearch: build.query<WarrantyHit[], { phone?: string; order?: string }>({
      query: (params) => ({ url: "/admin/repairs/warranty", params }),
      transformResponse: data<WarrantyHit[]>,
    }),
    createRepair: build.mutation<RepairDetail, RepairBody>({
      query: (body) => ({ url: "/admin/repairs", method: "POST", body }),
      transformResponse: data<RepairDetail>,
      invalidatesTags: ["Repairs"],
    }),
    updateRepair: build.mutation<RepairDetail, { id: number; body: RepairPatchBody }>({
      query: ({ id, body }) => ({ url: `/admin/repairs/${id}`, method: "PATCH", body }),
      transformResponse: data<RepairDetail>,
      // Une autre main-d'œuvre peut ramener la fiche à « Devis à valider » : liste et détail se relisent.
      invalidatesTags: ["Repairs"],
    }),
    // Les pièces et les étapes bougent le stock : la page Pièces se relit aussi.
    addRepairPart: build.mutation<RepairDetail, { id: number; partId: number; quantity: number }>({
      query: ({ id, ...body }) => ({ url: `/admin/repairs/${id}/parts`, method: "POST", body }),
      transformResponse: data<RepairDetail>,
      invalidatesTags: ["Repairs", "Parts"],
    }),
    updateRepairPart: build.mutation<RepairDetail, { id: number; lineId: number; quantity?: number; unitPrice?: number }>({
      query: ({ id, lineId, ...body }) => ({ url: `/admin/repairs/${id}/parts/${lineId}`, method: "PATCH", body }),
      transformResponse: data<RepairDetail>,
      invalidatesTags: ["Repairs", "Parts"],
    }),
    removeRepairPart: build.mutation<RepairDetail, { id: number; lineId: number }>({
      query: ({ id, lineId }) => ({ url: `/admin/repairs/${id}/parts/${lineId}`, method: "DELETE" }),
      transformResponse: data<RepairDetail>,
      invalidatesTags: ["Repairs", "Parts"],
    }),
    // `method` : le moyen de paiement, seulement pour le Rendu quand il y a de l'argent à encaisser.
    changeRepairStatus: build.mutation<RepairDetail, { id: number; status: RepairStatus; method?: PaymentMethod }>({
      query: ({ id, status, method }) => ({ url: `/admin/repairs/${id}/status`, method: "POST", body: { status, ...(method ? { method } : {}) } }),
      transformResponse: data<RepairDetail>,
      invalidatesTags: ["Repairs", "Parts"],
    }),
    // Remplacer l'appareil sous garantie : stock de l'appareil donné, reprise à 0 DA, caisse (si la différence n'est pas
    // nulle), Historique et stock des pièces bougent ensemble.
    replaceRepair: build.mutation<ReplaceDone, { id: number; body: ReturnType<typeof buildReplaceBody> }>({
      query: ({ id, body }) => ({ url: `/admin/repairs/${id}/replace`, method: "POST", body }),
      transformResponse: data<ReplaceDone>,
      invalidatesTags: ["Repairs", "Parts", "Orders", "Stats", "Cash", "Products", "History", "TradeIns"],
    }),
    deleteRepair: build.mutation<{ ok: true }, number>({
      query: (id) => ({ url: `/admin/repairs/${id}`, method: "DELETE" }),
      transformResponse: data<{ ok: true }>,
      invalidatesTags: ["Repairs", "Parts"],
    }),
  }),
});

export const {
  useRepairsQuery,
  useRepairCountsQuery,
  useRepairQuery,
  useWarrantySearchQuery,
  useCreateRepairMutation,
  useUpdateRepairMutation,
  useAddRepairPartMutation,
  useUpdateRepairPartMutation,
  useRemoveRepairPartMutation,
  useChangeRepairStatusMutation,
  useReplaceRepairMutation,
  useDeleteRepairMutation,
} = repairsApi;
