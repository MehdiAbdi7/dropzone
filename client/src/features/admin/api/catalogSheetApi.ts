import { api } from "@/lib/api";
import type { Condition, Options, ProductStatus } from "@/types/api";
import { data } from "./shared";

// Tout le catalogue pour la feuille imprimée (07/12) : chaque produit avec sa place et toutes ses variantes. Le prix d'achat
// n'arrive que pour l'admin (le serveur le retire pour les autres rôles).

export type SheetVariant = {
  id: number;
  sku: string;
  reference: string | null;
  options: Options;
  condition: Condition;
  grade: number | null;
  batteryHealth: number | null;
  price: number;
  purchasePrice: number | null;
  stock: number;
  status: ProductStatus;
  warrantyMonths: number | null;
  origin: string | null;
  withBox: boolean | null;
  replacedParts: string[];
  defects: string[];
  limitations: string[];
  details: string | null;
};

export type SheetProduct = {
  id: number;
  name: string;
  status: ProductStatus;
  category: { id: number; name: string };
  brand: { id: number; name: string } | null;
  // La marque d'un accessoire dans son type (Anker dans Chargeurs).
  maker: string | null;
  series: { id: number; name: string } | null;
  model: { id: number; name: string } | null;
  variants: SheetVariant[];
};

const catalogSheetApi = api.injectEndpoints({
  endpoints: (build) => ({
    catalogSheet: build.query<SheetProduct[], void>({
      query: () => "/admin/catalog/sheet",
      transformResponse: data<SheetProduct[]>,
      providesTags: ["Products"],
    }),
  }),
});

export const { useCatalogSheetQuery } = catalogSheetApi;
