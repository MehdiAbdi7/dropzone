import { z } from "zod";
import { phoneSchema } from "../orders/order.schema.js";

// Les comptes du personnel (lot 7). Le rôle « customer » n'est jamais proposé : un client s'inscrit seul.
// Un email en minuscules : `Sami@Mail.com` et `sami@mail.com` sont le même compte.
const email = z.string().trim().toLowerCase().pipe(z.email({ error: "Email invalide" }));
// Jamais « admin » : il n'y a qu'un Gérant, le patron (13/12). Il se crée hors de l'application (`npm run create-admin`).
const staffRole = z.enum(["store_manager", "order_manager", "seller", "technician"]);

export const createAccountSchema = z.object({
  // Facultatifs, voir staffName.ts : le back-office n'a plus qu'un champ « Nom », envoyé dans `firstName`.
  firstName: z.string().trim().max(80).default(""),
  lastName: z.string().trim().max(40).default(""),
  email,
  // Facultatif : le personnel n'a pas besoin d'un numéro. Même règle que partout s'il est donné.
  phone: phoneSchema.optional(),
  role: staffRole,
  // Même règle de force qu'à l'inscription (8 caractères au minimum, 72 au plus : bcrypt ignore la fin).
  password: z.string().min(8, { error: "8 caractères au minimum" }).max(72),
});
export type CreateAccountInput = z.infer<typeof createAccountSchema>;

// On ne devient jamais administrateur depuis l'application, ni à la création ni par un changement de rôle. On peut en
// revanche rétrograder.
// Les informations (24/12) : le nom, l'email et le téléphone. Un téléphone vide l'efface.
export const updateAccountSchema = z
  .object({
    firstName: z.string().trim().max(80).optional(),
    lastName: z.string().trim().max(40).optional(),
    email: email.optional(),
    phone: z.union([z.literal(""), phoneSchema]).optional(),
    role: staffRole.optional(),
    disabled: z.boolean().optional(),
  })
  .refine((body) => Object.values(body).some((value) => value !== undefined), { error: "Rien à modifier" });
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;

export const accountPasswordSchema = z.object({
  newPassword: z.string().min(8, { error: "8 caractères au minimum" }).max(72),
});
