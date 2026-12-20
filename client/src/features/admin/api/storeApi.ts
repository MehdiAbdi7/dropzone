import { api } from "@/lib/api";
import type { DayHours, StoreHours } from "@/lib/algiersTime";
import { data } from "./shared";

// Les horaires du magasin (14/11), réglés par l'admin. La lecture est publique
// (useStoreHoursQuery de features/orders/ordersApi) : le formulaire de commande en a besoin.
const storeApi = api.injectEndpoints({
  endpoints: (build) => ({
    saveStoreHours: build.mutation<StoreHours, StoreHours>({
      query: (body) => ({ url: "/admin/store/hours", method: "PUT", body }),
      transformResponse: data<StoreHours>,
      invalidatesTags: ["StoreHours", "Cash"],
    }),
    // Les horaires d'un jour précis (09/12). La caisse est relue : son heure de fermeture en dépend.
    saveDayHours: build.mutation<StoreHours, DayHours>({
      query: (body) => ({ url: "/admin/store/day-hours", method: "PUT", body }),
      transformResponse: data<StoreHours>,
      invalidatesTags: ["StoreHours", "Cash"],
    }),
    removeDayHours: build.mutation<StoreHours, string>({
      query: (date) => ({ url: `/admin/store/day-hours?date=${date}`, method: "DELETE" }),
      transformResponse: data<StoreHours>,
      invalidatesTags: ["StoreHours", "Cash"],
    }),
  }),
});

// La pause des commandes en ligne (09/12) : tout le comptoir peut la poser ou la lever. La lecture est publique
// (useOnlineOrdersQuery de features/orders/ordersApi), elle est relue après chaque changement grâce à l'étiquette.
const onlineOrdersApi = api.injectEndpoints({
  endpoints: (build) => ({
    saveOnlineOrdersPause: build.mutation<{ paused: boolean }, { paused: boolean }>({
      query: (body) => ({ url: "/admin/store/online-orders", method: "PUT", body }),
      transformResponse: data<{ paused: boolean }>,
      invalidatesTags: ["StoreHours"],
    }),
  }),
});

// La réservation illimitée (18/11) : l'avance et le numéro BaridiMob, lus et réglés par l'admin seul.
export type ReservationSettings = { advance: number; baridiNumber: string; ccpNumber: string };

const reservationApi = api.injectEndpoints({
  endpoints: (build) => ({
    reservationSettings: build.query<ReservationSettings, void>({
      query: () => "/admin/store/reservation",
      transformResponse: data<ReservationSettings>,
      providesTags: ["StoreHours"],
    }),
    saveReservationSettings: build.mutation<ReservationSettings, ReservationSettings>({
      query: (body) => ({ url: "/admin/store/reservation", method: "PUT", body }),
      transformResponse: data<ReservationSettings>,
      invalidatesTags: ["StoreHours"],
    }),
  }),
});

export const { useSaveStoreHoursMutation, useSaveDayHoursMutation, useRemoveDayHoursMutation } = storeApi;
export const { useSaveOnlineOrdersPauseMutation } = onlineOrdersApi;
export const { useReservationSettingsQuery, useSaveReservationSettingsMutation } = reservationApi;
