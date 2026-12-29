import { z } from "zod";

// L'email facultatif d'un client (29/12) : un champ laissé vide vaut « pas d'email » (null). Le même pour la commande et la réparation.
export const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.union([z.literal(""), z.email({ error: "Email invalide" })]))
  .transform((email) => email || null);
