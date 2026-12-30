import { api } from "@/lib/api";
import type { StoreHours } from "@/lib/algiersTime";
import type { CartItem, CartPreview, OrderDetail, OrderPhoto, OrderType, ReceiptState } from "@/types/api";
import type { RepairTracking } from "./repairTrack";

// Livraison ou réservation au magasin (14/11).
export type Fulfillment = "delivery" | "pickup";

type CheckoutBase = {
  items: CartItem[];
  fullName: string;
  phone: string;
  note?: string;
  acceptTerms: boolean;
  acceptLimitations: boolean;
  cartHash: string;
};

type CheckoutInput =
  | (CheckoutBase & { fulfillment: "delivery"; wilaya: string; commune: string; address: string })
  | (CheckoutBase & { fulfillment: "pickup" });

export type PlacedOrder = {
  number: number;
  dailyNumber: number;
  reference: string;
  total: number;
  phone: string;
  type: OrderType;
  // « 2026-11-15 » pour un retrait, null pour une livraison.
  pickupDate: string | null;
  pickupTime: string | null;
  // La réservation illimitée (18/11) : l'avance demandée ; null pour une réservation de deux jours.
  reservationMode?: "two_days" | "unlimited" | null;
  advanceAmount?: number | null;
};

function receiptForm(photo: Blob, fields: Record<string, string>): FormData {
  const form = new FormData();
  // Les champs texte AVANT le fichier : le serveur lit le corps dans l'ordre.
  for (const [name, value] of Object.entries(fields)) form.append(name, value);
  form.append("image", photo, "recu.jpg");
  return form;
}

const ordersApi = api.injectEndpoints({
  endpoints: (build) => ({
    // Une lecture en POST : le panier part dans le corps. RTK Query met le résultat
    // en cache par panier (et par mode de réception), et le recalcule dès qu'il change.
    cartPreview: build.query<CartPreview, { items: CartItem[]; fulfillment: Fulfillment }>({
      query: (body) => ({ url: "/orders/preview", method: "POST", body }),
      transformResponse: (body: { data: CartPreview }) => body.data,
      keepUnusedDataFor: 0,
    }),
    createOrder: build.mutation<PlacedOrder, CheckoutInput>({
      query: (body) => ({ url: "/orders", method: "POST", body }),
      transformResponse: (body: { data: PlacedOrder }) => body.data,
      invalidatesTags: ["MyOrders"],
    }),
    trackOrder: build.mutation<OrderDetail, { number: string | number; phone: string }>({
      query: (body) => ({ url: "/orders/track", method: "POST", body }),
      transformResponse: (body: { data: OrderDetail }) => body.data,
    }),
    // La même recherche quand le téléphone est connu d'avance (30/12) : gardée en mémoire, donc demandée dès qu'on vise l'icône.
    knownOrder: build.query<OrderDetail, { number: string; phone: string }>({
      query: (body) => ({ url: "/orders/track", method: "POST", body }),
      transformResponse: (body: { data: OrderDetail }) => body.data,
      providesTags: ["MyOrders"],
    }),
    // Les photos de l'appareil (17/12) : une lecture en POST, le numéro et le téléphone ne vont jamais dans l'adresse.
    trackPhotos: build.query<OrderPhoto[], { number: string | number; phone: string }>({
      query: (body) => ({ url: "/orders/track/photos", method: "POST", body }),
      transformResponse: (body: { data: OrderPhoto[] }) => body.data,
      keepUnusedDataFor: 0,
    }),
    myOrderPhotos: build.query<OrderPhoto[], number>({
      query: (number) => `/orders/mine/${number}/photos`,
      transformResponse: (body: { data: OrderPhoto[] }) => body.data,
      keepUnusedDataFor: 0,
    }),
    // Le reçu BaridiMob (12/12) : la photo part en multipart, avec le numéro et le téléphone (suivi sans compte).
    sendReceipt: build.mutation<ReceiptState, { number: string | number; phone: string; photo: Blob }>({
      query: ({ number, phone, photo }) => ({ url: "/orders/receipt", method: "POST", body: receiptForm(photo, { number: String(number), phone }) }),
      transformResponse: (body: { data: ReceiptState }) => body.data,
      invalidatesTags: ["MyOrders"],
    }),
    // Le même envoi depuis « Mon compte » : le numéro de la commande suffit, le compte prouve qui l'envoie.
    sendMyReceipt: build.mutation<ReceiptState, { number: number; photo: Blob }>({
      query: ({ number, photo }) => ({ url: `/orders/mine/${number}/receipt`, method: "POST", body: receiptForm(photo, {}) }),
      transformResponse: (body: { data: ReceiptState }) => body.data,
      invalidatesTags: ["MyOrders"],
    }),
    // Le suivi d'une réparation (atelier, étape 4) : le numéro et le téléphone dans le corps, sans connexion.
    trackRepair: build.mutation<RepairTracking, { number: string | number; phone: string }>({
      query: (body) => ({ url: "/repairs/track", method: "POST", body }),
      transformResponse: (body: { data: RepairTracking }) => body.data,
    }),
    // La réponse du client à son devis (21/11) : accepter ou refuser, avec le numéro et le téléphone, sans connexion.
    // Rend le suivi à jour.
    // `total` : le total du devis que le client a lu, obligatoire pour accepter (le magasin a pu corriger le prix).
    decideRepair: build.mutation<RepairTracking, { number: string | number; phone: string; decision: "accept" | "refuse"; total?: number }>({
      query: (body) => ({ url: "/repairs/track/decision", method: "POST", body }),
      transformResponse: (body: { data: RepairTracking }) => body.data,
    }),
    // L'avance de la réservation illimitée (18/11) : null quand le magasin ne la propose pas. Le numéro BaridiMob
    // n'est jamais ici : le client ne le reçoit que dans le suivi de sa commande, après l'appel du magasin.
    reservationOffer: build.query<{ unlimitedAdvance: number | null }, void>({
      query: () => "/store/reservation",
      transformResponse: (body: { data: { unlimitedAdvance: number | null } }) => body.data,
    }),
    // La pause des commandes en ligne (09/12) : vrai quand le magasin a arrêté les commandes du site (panne de connexion).
    // Le serveur refuse de toute façon la commande ; ceci sert à prévenir le client avant qu'il remplisse le formulaire.
    onlineOrders: build.query<{ paused: boolean }, void>({
      query: () => "/store/online-orders",
      transformResponse: (body: { data: { paused: boolean } }) => body.data,
      providesTags: ["StoreHours"],
    }),
    // Les horaires du magasin : ils décident des créneaux de retrait proposés.
    storeHours: build.query<StoreHours, void>({
      query: () => "/store/hours",
      transformResponse: (body: { data: StoreHours }) => body.data,
      providesTags: ["StoreHours"],
    }),
  }),
});

export const {
  useCartPreviewQuery,
  useCreateOrderMutation,
  useTrackOrderMutation,
  useKnownOrderQuery,
  usePrefetch: usePrefetchOrder,
  useTrackPhotosQuery,
  useMyOrderPhotosQuery,
  useSendReceiptMutation,
  useSendMyReceiptMutation,
  useTrackRepairMutation,
  useDecideRepairMutation,
  useStoreHoursQuery,
  useReservationOfferQuery,
  useOnlineOrdersQuery,
} = ordersApi;
