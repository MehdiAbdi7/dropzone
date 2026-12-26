import type { OrderPhoto } from "@/types/api";
import type { ReceivedSheet } from "@/lib/tradeIn";
import { api } from "@/lib/api";
import type { OrdersSort } from "@/features/admin/orders/ordersView";
import type { Condition, Options, OrderStatus, OrderType, Page, PaymentMethod } from "@/types/api";
import { data } from "./shared";

// Le tableau de bord, les commandes et les clients du back-office.

// Ce que toute commande du back-office sait depuis le 14/11 : son type, son numéro du jour et,
// pour un retrait, son créneau. Les dates arrivent en ISO (colonnes DATE).
type OrderReception = {
  type: OrderType;
  dailyNumber: number;
  reference: string;
  businessDate: string;
  pickupDate: string | null;
  pickupTime: string | null;
  // La réservation illimitée avec avance BaridiMob (18/11) : mode, avance demandée, numéro envoyé (et quand),
  // avance reçue (et quand). Vides pour une réservation de deux jours, une livraison ou une vente.
  reservationMode?: "two_days" | "unlimited" | null;
  advanceAmount?: number | null;
  baridiNumber?: string | null;
  baridiSharedAt?: string | null;
  advancePaidAt?: string | null;
  ccpNumber?: string | null;
  // Les photos de l'appareil montrées au client (17/12) : leurs numéros ; les images via `useOrderPhotosQuery`.
  photos?: { id: number }[];
  // Le reçu BaridiMob du client (12/12) : son état ; la photo se lit à part (`useOrderReceiptQuery`).
  receipt?: { uploadedAt: string; refusedAt: string | null; refusalReason: string | null } | null;
  // null pour un retrait ou une vente au magasin.
  wilaya: string | null;
};

export type AdminOrderRow = OrderReception & {
  id: number;
  number: number;
  fullName: string;
  phone: string;
  total: number;
  status: OrderStatus;
  createdAt: string;
  // Quand le serveur a reçu une vente faite sans réseau (09/12) ; null pour une commande faite en ligne.
  offlineSyncedAt: string | null;
  // L'employé qui a saisi la commande reçue par téléphone (19/11) ; null pour une commande du site.
  takenById: number | null;
  _count: { items: number };
};

// Le tri de la liste des clients (13/12). Absent = « recent », ce qui garde l'adresse gardée pour le hors ligne.
export type CustomerOrders = {
  orders: {
    id: number;
    number: number;
    reference?: string;
    type: OrderType;
    status: OrderStatus;
    total: number;
    createdAt: string;
    items: { name: string; quantity: number }[];
    // Passée sans compte avec le numéro du client.
    withoutAccount: boolean;
  }[];
  bought: { count: number; total: number };
};

export type CustomerSort = "recent" | "oldest" | "name" | "orders";

export type AdminOrder = OrderReception & {
  id: number;
  number: number;
  status: OrderStatus;
  createdAt: string;
  offlineSyncedAt: string | null;
  fullName: string;
  phone: string;
  commune: string | null;
  address: string | null;
  note: string | null;
  subtotal: number;
  shippingFee: number;
  total: number;
  limitationsAccepted: boolean;
  // La commande reçue par téléphone (19/11) : qui l'a saisie (l'identifiant, puis son nom) ; null pour une commande du site.
  takenById: number | null;
  takenByName: string | null;
  allowedTransitions: OrderStatus[];
  user: { id: number; email: string; firstName: string; lastName: string } | null;
  // L'argent de la commande et ses traces (lot 2) : ce qui est payé (net des corrections), chaque
  // mouvement du journal, le bénéfice (null = prix d'achat inconnu) et les modifications faites.
  paid: number;
  payments: { id: number; createdAt: string; amount: number; method: PaymentMethod; kind: string; note: string | null }[];
  profit: number | null;
  events: { id: number; createdAt: string; kind: "edited" | "deleted"; summary: string; amountDelta: number }[];
  items: {
    id: number;
    reference: string;
    name: string;
    options: Options;
    condition: Condition;
    conditionReport: string | null;
    // La garantie au jour de la commande (null pour un accessoire ou une commande d'avant).
    warrantyMonths?: number | null;
    unitPrice: number;
    // Le prix catalogue d'origine et qui a accordé le prix actuel (lot 3) ; null pour une commande
    // d'avant le lot 3 ou une ligne sans remise.
    listPrice: number | null;
    grantedByName: string | null;
    quantity: number;
    isGift: boolean;
    // La fiche de l'article (03/12) : photo, pays d'origine, référence du magasin, écran. Absents d'une API pas encore
    // déployée.
    image?: string | null;
    origin?: string | null;
    screen?: string | null;
    serialNumber?: string | null;
    batteryHealth?: number | null;
  }[];
  // La réduction totale de la commande (lot 3), 0 sans prix catalogue connu.
  discount: number;
  // Les téléphones repris d'un échange (lot 5, plusieurs depuis le 30/11) ; liste vide pour toute autre commande. `listedAt` : mis en vente.
  tradeIns: {
    id: number;
    price: number;
    color: string;
    listedAt: string | null;
    deviceModel: { id: number; brand: string; name: string };
    // La fiche telle que le client a rendu l'appareil (14/12) ; absente d'une réponse gardée d'avant.
    received?: ReceivedSheet;
  }[];
};

// Un prix négocié : une ligne de la commande par son `id`, son nouveau prix accordé.
export type NegotiatedPrice = { id: number; unitPrice: number };

// Le corps de PATCH /admin/orders/:id : une ligne existante par son `id`, un nouvel article par son
// `reference` ; une ligne payante qui n'est pas listée est retirée.
export type EditOrderLine = { id: number; quantity: number; unitPrice: number } | { reference: string; quantity: number; unitPrice: number };
export type EditOrderBody = {
  lines: EditOrderLine[];
  method?: PaymentMethod;
  fullName?: string;
  phone?: string;
  note?: string | null;
};

export type Stats = {
  revenueToday: number;
  revenueMonth: number;
  ordersToday: number;
  ordersByStatus: Partial<Record<OrderStatus, number>>;
  // Les retraits attendus aujourd'hui, par heure (14/11).
  pickupsToday: { id: number; reference: string; dailyNumber: number; fullName: string; phone: string; pickupTime: string; total: number }[];
  // La journée de caisse ; cashedToday : tout ce qui est encaissé aujourd'hui, tous moyens.
  cash: { open: boolean; closed: boolean; expectedCash: number | null; cashedToday: number };
  refurbishedAvailable: number;
  refurbishedSold: number;
};

export type Customer = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  addressWilaya: string | null;
  createdAt: string;
  _count: { orders: number };
  // Un client qui n'a pas de compte : un email vide et un `id` négatif.
  withoutAccount?: boolean;
  references?: string[];
};

const ordersApi = api.injectEndpoints({
  endpoints: (build) => ({
    stats: build.query<Stats, void>({
      query: () => "/admin/stats",
      transformResponse: data<Stats>,
      providesTags: ["Stats"],
    }),
    adminOrders: build.query<Page<AdminOrderRow>, { status?: OrderStatus; type?: OrderType; stage?: "new" | "ongoing"; q?: string; sort?: OrdersSort; page: number; limit?: number }>({
      query: (params) => ({ url: "/admin/orders", params }),
      providesTags: ["Orders"],
    }),
    adminOrder: build.query<AdminOrder, number>({
      query: (id) => `/admin/orders/${id}`,
      transformResponse: data<AdminOrder>,
      providesTags: (_result, _error, id) => [{ type: "Orders", id }],
    }),
    // `prices` : les prix négociés (lot 3), acceptés avec la confirmation d'une livraison.
    changeStatus: build.mutation<unknown, { id: number; status: OrderStatus; prices?: NegotiatedPrice[] }>({
      query: ({ id, status, prices }) => ({
        url: `/admin/orders/${id}/status`,
        method: "PATCH",
        body: { status, ...(prices && prices.length > 0 ? { prices } : {}) },
      }),
      invalidatesTags: (_result, _error, { id }) => ["Orders", { type: "Orders", id }, "Stats", "Products", "History"],
    }),
    // La réservation d'un client venu la retirer, par son numéro (16/12).
    findPickup: build.query<AdminOrder, string>({
      query: (number) => ({ url: "/admin/pickups/find", params: { number } }),
      transformResponse: data<AdminOrder>,
      providesTags: ["Orders"],
    }),
    // Valider un retrait au comptoir (14/11) : le paiement entre dans la caisse du jour.
    validatePickup: build.mutation<unknown, { id: number; method: PaymentMethod; prices?: NegotiatedPrice[] }>({
      query: ({ id, method, prices }) => ({
        url: `/admin/orders/${id}/pickup`,
        method: "POST",
        body: { method, ...(prices && prices.length > 0 ? { prices } : {}) },
      }),
      invalidatesTags: (_result, _error, { id }) => ["Orders", { type: "Orders", id }, "Stats", "Cash", "History"],
    }),
    // Réservation illimitée (18/11) : « Envoyer le numéro BaridiMob » (le client le voit dans son suivi), puis
    // « Avance reçue » (l'avance entre dans l'argent du jour, la réservation passe « en cours »).
    shareBaridiNumber: build.mutation<unknown, number>({
      query: (id) => ({ url: `/admin/orders/${id}/baridi-number`, method: "POST", body: {} }),
      invalidatesTags: (_result, _error, id) => ["Orders", { type: "Orders", id }],
    }),
    // La photo du reçu BaridiMob (12/12), lue seulement quand la fenêtre s'ouvre : elle ne voyage pas avec la commande.
    orderReceipt: build.query<{ mimeType: string; data: string; uploadedAt: string } | null, number>({
      query: (id) => `/admin/orders/${id}/receipt`,
      transformResponse: (body: { data: { mimeType: string; data: string; uploadedAt: string } | null }) => body.data,
      providesTags: (_result, _error, id) => [{ type: "Orders", id: `receipt-${id}` }],
    }),
    // Les photos de l'appareil (17/12), lues seulement quand la fenêtre s'ouvre.
    orderPhotos: build.query<OrderPhoto[], number>({
      query: (id) => `/admin/orders/${id}/photos`,
      transformResponse: (body: { data: OrderPhoto[] }) => body.data,
      providesTags: (_result, _error, id) => [{ type: "Orders", id: `photos-${id}` }],
    }),
    addOrderPhoto: build.mutation<unknown, { id: number; photo: Blob }>({
      query: ({ id, photo }) => {
        const form = new FormData();
        form.append("image", photo, "photo.jpg");
        return { url: `/admin/orders/${id}/photos`, method: "POST", body: form };
      },
      invalidatesTags: (_result, _error, { id }) => [{ type: "Orders", id }, { type: "Orders", id: `photos-${id}` }],
    }),
    removeOrderPhoto: build.mutation<unknown, { id: number; photoId: number }>({
      query: ({ id, photoId }) => ({ url: `/admin/orders/${id}/photos/${photoId}`, method: "DELETE" }),
      invalidatesTags: (_result, _error, { id }) => [{ type: "Orders", id }, { type: "Orders", id: `photos-${id}` }],
    }),
    refuseReceipt: build.mutation<unknown, { id: number; reason: string }>({
      query: ({ id, reason }) => ({ url: `/admin/orders/${id}/receipt/refuse`, method: "POST", body: { reason } }),
      invalidatesTags: (_result, _error, { id }) => ["Orders", { type: "Orders", id }],
    }),
    // Pas de moyen de paiement à choisir : le RIP BaridiMob et le CCP sont le même compte (23/12), et l'API note
    // « BaridiMob » quand on n'en donne pas.
    receiveAdvance: build.mutation<unknown, number>({
      query: (id) => ({ url: `/admin/orders/${id}/advance-received`, method: "POST", body: {} }),
      invalidatesTags: (_result, _error, id) => ["Orders", { type: "Orders", id }, "Stats", "Cash", "History"],
    }),
    // L'avance d'une commande, changée tant qu'elle n'est pas reçue (20/12).
    setAdvance: build.mutation<unknown, { id: number; amount: number }>({
      query: ({ id, amount }) => ({ url: `/admin/orders/${id}/advance`, method: "POST", body: { amount } }),
      invalidatesTags: (_result, _error, { id }) => ["Orders", { type: "Orders", id }, "Stats", "Cash", "History"],
    }),
    // Encaisser une livraison livrée (17/11, lot 4) : l'argent est arrivé, hors caisse.
    collectDelivery: build.mutation<unknown, { id: number; method: PaymentMethod }>({
      query: ({ id, method }) => ({ url: `/admin/orders/${id}/collect`, method: "POST", body: { method } }),
      invalidatesTags: (_result, _error, { id }) => ["Orders", { type: "Orders", id }, "Stats", "Cash", "History"],
    }),
    // Un colis qui revient (17/11) : le stock revient, `fee` est ce que DropZone paie à la société.
    returnDelivery: build.mutation<unknown, { id: number; fee: number; method: PaymentMethod }>({
      query: ({ id, fee, method }) => ({ url: `/admin/orders/${id}/return`, method: "POST", body: { fee, method } }),
      invalidatesTags: (_result, _error, { id }) => ["Orders", { type: "Orders", id }, "Stats", "Cash", "Products", "History"],
    }),
    // Modifier une commande après coup (lot 2) : stock, argent et trace suivent côté serveur.
    editOrder: build.mutation<unknown, { id: number } & EditOrderBody>({
      query: ({ id, ...body }) => ({ url: `/admin/orders/${id}`, method: "PATCH", body }),
      invalidatesTags: (_result, _error, { id }) => ["Orders", { type: "Orders", id }, "Stats", "Cash", "Products", "History"],
    }),
    deleteOrder: build.mutation<{ id: number; refunded: number }, number>({
      query: (id) => ({ url: `/admin/orders/${id}`, method: "DELETE" }),
      transformResponse: data<{ id: number; refunded: number }>,
      invalidatesTags: ["Orders", "Stats", "Cash", "Products", "History"],
    }),
    customers: build.query<Page<Customer>, { q?: string; page: number; sort?: CustomerSort }>({
      query: (params) => ({ url: "/admin/customers", params }),
      providesTags: ["Customers"],
    }),
    deleteCustomer: build.mutation<{ orders: number }, number>({
      query: (id) => ({ url: `/admin/customers/${id}`, method: "DELETE" }),
      transformResponse: data<{ orders: number }>,
      invalidatesTags: ["Customers", "Orders", "Stats", "Cash", "Products", "History"],
    }),
    customerOrders: build.query<CustomerOrders, number>({
      query: (id) => `/admin/customers/${id}/orders`,
      transformResponse: data<CustomerOrders>,
      providesTags: ["Orders"],
    }),
  }),
});

export const {
  useDeleteCustomerMutation,
  useStatsQuery,
  useAdminOrdersQuery,
  useAdminOrderQuery,
  useChangeStatusMutation,
  useValidatePickupMutation,
  useLazyFindPickupQuery,
  useShareBaridiNumberMutation,
  useReceiveAdvanceMutation,
  useSetAdvanceMutation,
  useOrderReceiptQuery,
  useOrderPhotosQuery,
  useAddOrderPhotoMutation,
  useRemoveOrderPhotoMutation,
  useRefuseReceiptMutation,
  useCollectDeliveryMutation,
  useReturnDeliveryMutation,
  useEditOrderMutation,
  useDeleteOrderMutation,
  useCustomersQuery,
  useCustomerOrdersQuery,
} = ordersApi;
