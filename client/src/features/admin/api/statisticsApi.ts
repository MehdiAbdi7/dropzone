import { api } from "@/lib/api";
import type { Condition, Options } from "@/types/api";
import type { SheetProduct, SheetVariant } from "./catalogSheetApi";
import { data } from "./shared";

// La page Statistiques (16/12) : les articles vendus de la période et ce que l'Historique ne compte pas.
export type StatLine = {
  category: string | null;
  brand: string | null;
  series: string | null;
  model: string | null;
  name: string;
  // Stockage, couleur… recopiés sur la ligne de commande.
  options: Record<string, string> | null;
  condition: "new" | "refurbished";
  units: number;
  revenue: number;
  // Sur les seules unités dont le prix d'achat est connu.
  profit: number;
  unknownCostUnits: number;
  orderIds: number[];
};

type Unfinished = { pending: number; cancelled: number; lost: number };

export type Statistics = {
  lines: StatLine[];
  // Les livraisons, étape par étape.
  delivery: Unfinished & { toConfirm: number; preparing: number; shipped: number; delivered: number };
  pickup: Unfinished;
  repairsReceived: number;
  tradeIns: { count: number; total: number };
};

// Un article vendu et sa fiche, pour l'Excel des ventes (25/12). `product` et `variant` : null quand ils ont été supprimés depuis.
export type SoldItem = {
  orderId: number;
  reference: string;
  name: string;
  options: Options | null;
  condition: Condition;
  // L'état de l'appareil en une phrase, recopié à la vente.
  conditionReport: string | null;
  warrantyMonths: number | null;
  quantity: number;
  unitPrice: number;
  listPrice: number | null;
  unitCost: number | null;
  isGift: boolean;
  product: (Omit<SheetProduct, "variants"> & { specs: Options | null }) | null;
  variant: SheetVariant | null;
};

const statisticsApi = api.injectEndpoints({
  endpoints: (build) => ({
    statistics: build.query<Statistics, { from: string; to: string; type?: string }>({
      query: (params) => ({ url: "/admin/statistics", params }),
      transformResponse: data<Statistics>,
      // Les mêmes gestes que ceux qui périment l'Historique périment ces chiffres.
      providesTags: ["History"],
    }),
    soldItems: build.query<SoldItem[], { from: string; to: string }>({
      query: (params) => ({ url: "/admin/statistics/sales", params }),
      transformResponse: data<SoldItem[]>,
      providesTags: ["History"],
    }),
  }),
});

export const { useSoldItemsQuery, useStatisticsQuery } = statisticsApi;
