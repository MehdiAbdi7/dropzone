import { z } from "zod";
import { replacementTradeInSchema } from "../exchanges/exchange.schema.js";
import { clientName, paymentMethodSchema, phoneSchema } from "../orders/order.schema.js";
import { orderNumberInput, repairNumberInput } from "../../utils/reference.js";
import { optionalEmail } from "../../utils/optionalEmail.js";

// Les fiches de réparation (18/11, étape 2). Tous les textes sont bornés : la fiche est saisie au comptoir, mais
// un texte énorme ne doit jamais atteindre la base. Aucun champ pour un code de déverrouillage : Zod ignore ce
// qu'il ne connaît pas, et la fiche n'a de toute façon pas de colonne pour lui.
const spaced = (text: string) => text.replace(/\s+/g, " ");
const short = (min: number, max: number) => z.string().trim().min(min).max(max).transform(spaced);
// Un texte facultatif : vide, c'est « rien » (la fiche garde null).
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((text) => (text === "" ? null : spaced(text)));

const laborPrice = z.number().int().min(0).max(10_000_000);

export const repairBodySchema = z.object({
  fullName: clientName,
  phone: phoneSchema,
  email: optionalEmail.optional(),
  deviceName: short(2, 80),
  deviceColor: optionalText(300).optional(),
  deviceState: optionalText(300).optional(),
  issue: short(3, 500),
  accessories: optionalText(300).optional(),
  laborPrice: laborPrice.optional(),
  // L'article de la vente d'origine : la garantie est recalculée par le serveur, jamais lue du client.
  originItemId: z.number().int().positive().optional(),
  forceOutOfWarranty: z.boolean().optional(),
});
export type RepairInput = z.infer<typeof repairBodySchema>;

export const repairPatchSchema = z.object({
  fullName: clientName.optional(),
  phone: phoneSchema.optional(),
  email: optionalEmail.optional(),
  deviceName: short(2, 80).optional(),
  deviceColor: optionalText(300).optional(),
  deviceState: optionalText(300).optional(),
  issue: short(3, 500).optional(),
  accessories: optionalText(300).optional(),
  // null : on efface la main-d'œuvre (le devis n'est plus fixé).
  laborPrice: laborPrice.nullable().optional(),
  note: optionalText(1000).optional(),
});
export type RepairPatch = z.infer<typeof repairPatchSchema>;

// Les pièces d'une fiche : une quantité de 1 à 100 par ligne.
const lineQuantity = z.number().int().min(1).max(100);
export const repairLineBodySchema = z.object({ partId: z.number().int().positive(), quantity: lineQuantity });
// La quantité, ou le prix que le client paie pour CETTE ligne (15/12, pour l'arranger) : la pièce garde son prix.
export const repairLinePatchSchema = z
  .object({ quantity: lineQuantity.optional(), unitPrice: laborPrice.optional() })
  .refine((body) => body.quantity !== undefined || body.unitPrice !== undefined, { error: "Rien à changer" });
export type RepairLinePatch = z.infer<typeof repairLinePatchSchema>;
export const repairLineParamsSchema = z.object({ id: z.coerce.number().int().positive(), lineId: z.coerce.number().int().positive() });

// Le moyen de paiement ne sert qu'au Rendu, et seulement s'il y a de l'argent à encaisser (le service tranche).
export const repairStatusBodySchema = z.object({
  status: z.enum(["received", "quote", "in_repair", "ready", "to_return", "returned"]),
  method: paymentMethodSchema.optional(),
});

// Remplacer l'appareil sous garantie (étape 6) : ce que le magasin donne (un seul article, au prix catalogue ou
// négocié ; le prix n'est pas lu pour un même modèle), l'appareil en panne et le moyen de paiement de la différence.
export const replaceBodySchema = z.object({
  method: paymentMethodSchema,
  acceptLimitations: z.boolean().default(false),
  line: z.object({
    reference: z.string().trim().toUpperCase().min(3).max(40),
    unitPrice: z.number().int().min(0).max(10_000_000).optional(),
  }),
  tradeIn: replacementTradeInSchema,
});
export type ReplaceInput = z.infer<typeof replaceBodySchema>;

export const REPAIR_STAGES = ["open", "new", "ongoing", "received", "quote", "in_repair", "ready", "to_return", "returned", "today"] as const;

export const repairListQuerySchema = z.object({
  // « open » : tout sauf les fiches rendues. Les deux onglets de la page (comme « Nouvelles » et « En cours » des
  // commandes) : « new » = les appareils juste reçus, « ongoing » = les autres fiches pas encore rendues.
  // « today » (12/12) : les fiches rendues aujourd'hui (jour d'Alger), pour rouvrir le ticket du client.
  stage: z.enum(REPAIR_STAGES).default("open"),
  q: z.string().trim().max(60).default(""),
});
export type RepairListQuery = z.infer<typeof repairListQuerySchema>;

export const warrantyQuerySchema = z
  .object({
    phone: phoneSchema.optional(),
    order: orderNumberInput.optional(),
  })
  .refine((query) => query.phone !== undefined || query.order !== undefined, {
    error: "Indiquez le téléphone du client ou le numéro de la commande",
  });
export type WarrantyQuery = z.infer<typeof warrantyQuerySchema>;

// Le suivi public : le numéro et le téléphone dans le corps d'un POST, jamais dans l'URL (qui finit dans les logs).
// Le numéro est relu par utils/reference.ts (« R-061226-01 », ou un ancien numéro).
export const repairTrackSchema = z.object({
  number: repairNumberInput,
  phone: phoneSchema,
});

// La réponse du client à son devis (21/11), depuis le suivi : accepter fait passer la fiche En réparation, refuser la
// laisse « À rendre sans réparation ». Même numéro et même téléphone que le suivi. Accepter envoie aussi le TOTAL que le
// client a lu : le magasin peut corriger le prix tant que la fiche est à « Devis à valider », et le client ne doit
// accepter que ce qu'il a vu (le serveur compare, dans la transaction de l'accord). Refuser n'a rien à comparer.
export const repairDecisionSchema = repairTrackSchema
  .extend({ decision: z.enum(["accept", "refuse"]), total: z.number().int().min(0).max(100_000_000).optional() })
  .refine((body) => body.decision === "refuse" || body.total !== undefined, { path: ["total"], error: "Indiquez le total du devis que vous avez lu" });
export type RepairDecision = "accept" | "refuse";
