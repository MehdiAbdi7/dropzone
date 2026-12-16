import { api } from "@/lib/api";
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
  delivery: Unfinished;
  pickup: Unfinished;
  repairsReceived: number;
  tradeIns: { count: number; total: number };
};

const statisticsApi = api.injectEndpoints({
  endpoints: (build) => ({
    statistics: build.query<Statistics, { from: string; to: string; type?: string }>({
      query: (params) => ({ url: "/admin/statistics", params }),
      transformResponse: data<Statistics>,
      // Les mêmes gestes que ceux qui périment l'Historique périment ces chiffres.
      providesTags: ["History"],
    }),
  }),
});

export const { useStatisticsQuery } = statisticsApi;
