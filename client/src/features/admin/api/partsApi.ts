import { api } from "@/lib/api";
import type { PartCategoryRow, PartDevice, PartDeviceBrand } from "../parts/partsView";
import { data } from "./shared";

// Les pièces de l'atelier (18/11, étape 1) : la liste, la création, les arrivages, les corrections de stock et
// le journal d'une pièce. Réservé à l'admin (aucune route dans la table des droits).

export type PartRow = {
  id: number;
  name: string;
  // La catégorie (Batterie, Afficheur…) : une pièce est toujours rangée dans l'une d'elles.
  categoryId: number;
  // Le prix d'achat moyen : recalculé à chaque arrivage.
  purchasePrice: number;
  salePrice: number;
  stock: number;
  // L'état (14/12). Absent tant que l'API en ligne n'est pas à jour.
  salvaged?: boolean;
  compatible?: boolean;
  batteryHealth?: number | null;
  // Les appareils sur lesquels elle va (03/12). Absent tant que l'API en ligne n'est pas à jour.
  modelIds?: number[];
  createdAt: string;
  updatedAt: string;
};

export type PartMovementRow = {
  id: number;
  createdAt: string;
  kind: "arrival" | "correction" | "repair" | "repair_return" | "salvage" | "trade_in_use";
  delta: number;
  unitCost: number | null;
  stockAfter: number;
  note: string | null;
  userId: number | null;
};

export type PartBody = { name: string; categoryId: number; purchasePrice: number; salePrice: number; stock?: number; modelIds?: number[]; salvaged?: boolean; compatible?: boolean; batteryHealth?: number | null };
export type PartPatchBody = { name?: string; categoryId?: number; purchasePrice?: number; salePrice?: number; modelIds?: number[]; salvaged?: boolean; compatible?: boolean; batteryHealth?: number | null };

export type { PartCategoryRow, PartDeviceBrand };

const partsApi = api.injectEndpoints({
  endpoints: (build) => ({
    // `q` : un morceau du nom, sans tenir compte des accents ni de la casse.
    parts: build.query<PartRow[], string>({
      query: (q) => ({ url: "/admin/parts", params: { q } }),
      transformResponse: data<PartRow[]>,
      providesTags: ["Parts"],
    }),
    // Les catégories de pièces (21/11), avec le nombre de pièces de chacune : relues avec les pièces (même étiquette).
    partCategories: build.query<PartCategoryRow[], void>({
      query: () => "/admin/part-categories",
      transformResponse: data<PartCategoryRow[]>,
      providesTags: ["Parts"],
    }),
    // L'arbre marque, série, modèle (03/12) : les appareils qu'on peut lier à une pièce.
    partDevices: build.query<PartDeviceBrand[], void>({
      query: () => "/admin/part-devices",
      transformResponse: data<PartDeviceBrand[]>,
      providesTags: ["Parts"],
    }),
    createPartCategory: build.mutation<PartCategoryRow, { name: string; device: PartDevice }>({
      query: (body) => ({ url: "/admin/part-categories", method: "POST", body }),
      transformResponse: data<PartCategoryRow>,
      invalidatesTags: ["Parts"],
    }),
    renamePartCategory: build.mutation<PartCategoryRow, { id: number; name: string }>({
      query: ({ id, name }) => ({ url: `/admin/part-categories/${id}`, method: "PATCH", body: { name } }),
      transformResponse: data<PartCategoryRow>,
      invalidatesTags: ["Parts"],
    }),
    deletePartCategory: build.mutation<{ ok: true }, number>({
      query: (id) => ({ url: `/admin/part-categories/${id}`, method: "DELETE" }),
      transformResponse: data<{ ok: true }>,
      invalidatesTags: ["Parts"],
    }),
    createPart: build.mutation<PartRow, PartBody>({
      query: (body) => ({ url: "/admin/parts", method: "POST", body }),
      transformResponse: data<PartRow>,
      invalidatesTags: ["Parts"],
    }),
    updatePart: build.mutation<PartRow, { id: number; body: PartPatchBody }>({
      query: ({ id, body }) => ({ url: `/admin/parts/${id}`, method: "PATCH", body }),
      transformResponse: data<PartRow>,
      invalidatesTags: ["Parts"],
    }),
    deletePart: build.mutation<{ ok: true }, number>({
      query: (id) => ({ url: `/admin/parts/${id}`, method: "DELETE" }),
      transformResponse: data<{ ok: true }>,
      invalidatesTags: ["Parts"],
    }),
    addArrival: build.mutation<PartRow, { id: number; quantity: number; unitCost: number }>({
      query: ({ id, ...body }) => ({ url: `/admin/parts/${id}/arrivals`, method: "POST", body }),
      transformResponse: data<PartRow>,
      invalidatesTags: ["Parts"],
    }),
    correctStock: build.mutation<PartRow, { id: number; stock: number; note?: string }>({
      query: ({ id, ...body }) => ({ url: `/admin/parts/${id}/corrections`, method: "POST", body }),
      transformResponse: data<PartRow>,
      invalidatesTags: ["Parts"],
    }),
    // Le journal d'une pièce : relu après chaque arrivage ou correction (même étiquette que la liste).
    partMovements: build.query<PartMovementRow[], number>({
      query: (id) => `/admin/parts/${id}/movements`,
      transformResponse: data<PartMovementRow[]>,
      providesTags: ["Parts"],
    }),
  }),
});

export const {
  usePartsQuery,
  usePartCategoriesQuery,
  usePartDevicesQuery,
  useDeletePartMutation,
  useCreatePartCategoryMutation,
  useRenamePartCategoryMutation,
  useDeletePartCategoryMutation,
  useCreatePartMutation,
  useUpdatePartMutation,
  useAddArrivalMutation,
  useCorrectStockMutation,
  usePartMovementsQuery,
} = partsApi;
