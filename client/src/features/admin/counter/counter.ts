import { emptyTradeIn, type TradeInDraft } from "@/features/admin/exchange/exchange";
import { emptyPhoneDraft, type PhoneOrderDraft } from "@/features/admin/sales/phoneOrder";
import type { SaleForm, TicketLine } from "@/features/admin/sales/ticket";
import type { PendingScope } from "@/lib/offline/pending";
import type { OrderType, PaymentMethod, Role } from "@/types/api";

// Le comptoir (10/12) : quatre gestes sur une seule page. Chacun garde SA saisie.
export type Mode = "sale" | "delivery" | "pickup" | "exchange";

export const MODES: { mode: Mode; label: string; list: string; scope: PendingScope; type: OrderType }[] = [
  { mode: "sale", label: "Vente", list: "Liste des ventes", scope: "store", type: "in_store" },
  { mode: "delivery", label: "Livraison", list: "Liste des livraisons", scope: "delivery", type: "delivery" },
  { mode: "pickup", label: "Réservation", list: "Liste des réservations", scope: "pickup", type: "pickup" },
  { mode: "exchange", label: "Échange", list: "Liste des échanges", scope: "exchange", type: "exchange" },
];

// Le responsable des commandes (15/12) saisit une livraison ou une réservation : la vente et l'échange encaissent.
export const counterModes = (role: Role) =>
  role === "order_manager" ? MODES.filter((item) => item.mode === "delivery" || item.mode === "pickup") : MODES;

// Un mode absent de la liste du rôle mène à son premier mode.
export const modeFrom = (value: string | null, allowed = MODES): Mode => (allowed.find((item) => item.mode === value) ?? allowed[0]).mode;

export type ModeState = {
  lines: TicketLine[];
  form: SaleForm;
  method: PaymentMethod;
  note: string;
  // Les limitations acceptées par le client, pour les appareils nommés ici (changer d'appareil décoche).
  acceptedFor: string | null;
  // Livraison et réservation : l'adresse ou le jour.
  phone: PhoneOrderDraft;
  // Échange : les téléphones que le client rend.
  tradeIns: TradeInDraft[];
};

export const emptyMode = (mode: Mode): ModeState => ({
  lines: [],
  form: { fullName: "", phone: "" },
  method: "cash",
  note: "",
  acceptedFor: null,
  phone: emptyPhoneDraft(mode === "pickup" ? "pickup" : "delivery"),
  tradeIns: [emptyTradeIn()],
});

// Des constantes : useStoredState a besoin de la même valeur de départ à chaque affichage.
export const EMPTY_MODES: Record<Mode, ModeState> = {
  sale: emptyMode("sale"),
  delivery: emptyMode("delivery"),
  pickup: emptyMode("pickup"),
  exchange: emptyMode("exchange"),
};
