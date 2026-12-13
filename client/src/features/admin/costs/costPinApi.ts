import { api } from "@/lib/api";
import { keepUnlock, unlockToken } from "@/lib/costUnlock";
import { data } from "../api/shared";

// Le code à 4 chiffres des prix d'achat (27/11) : savoir s'il existe et le taper (tous les rôles du back-office), le régler
// et le retirer (l'admin seul). L'API ne renvoie jamais le code : seulement « un code existe-t-il ».
// `fingerprint` : pour vérifier le code hors ligne (offlinePin.ts), donnée au Gérant seul.
export type CostPinStatus = { configured: boolean; fingerprint?: string };

const costPinApi = api.injectEndpoints({
  endpoints: (build) => ({
    costPinStatus: build.query<CostPinStatus, void>({
      query: () => "/admin/cost-pin",
      transformResponse: data<CostPinStatus>,
      providesTags: ["CostPin"],
    }),
    // Une erreur 401 (« Code incorrect ») ou 429 (trop d'essais) est une réponse normale : le dialogue la montre.
    verifyCostPin: build.mutation<{ ok: true; unlock: string }, string>({
      query: (pin) => ({ url: "/admin/cost-pin/verify", method: "POST", body: { pin } }),
      transformResponse: data<{ ok: true; unlock: string }>,
      // Le laissez-passer est rangé, puis ce qui a été lu sans les prix se relit.
      onQueryStarted: async (_pin, { dispatch, queryFulfilled }) => {
        try {
          const { data: result } = await queryFulfilled;
          const first = unlockToken() === null;
          keepUnlock(result.unlock);
          if (first) dispatch(api.util.invalidateTags(["Products", "Orders", "History", "Parts", "Repairs", "TradeIns"]));
        } catch {
          // Code faux ou réseau : la fenêtre du code le dit.
        }
      },
    }),
    setCostPin: build.mutation<CostPinStatus, string>({
      query: (pin) => ({ url: "/admin/cost-pin", method: "PUT", body: { pin } }),
      transformResponse: data<CostPinStatus>,
      invalidatesTags: ["CostPin"],
    }),
    clearCostPin: build.mutation<CostPinStatus, void>({
      query: () => ({ url: "/admin/cost-pin", method: "DELETE" }),
      transformResponse: data<CostPinStatus>,
      invalidatesTags: ["CostPin"],
    }),
  }),
});

export const { useCostPinStatusQuery, useVerifyCostPinMutation, useSetCostPinMutation, useClearCostPinMutation } = costPinApi;
