import { z } from "zod";
import { WILAYAS } from "../../config/wilayas.js";
import { phoneSchema } from "../orders/order.schema.js";

const name = z.string().trim().min(2).max(40);
// Un email en minuscules : `Ali@Mail.com` et `ali@mail.com` sont le même compte.
const email = z.string().trim().toLowerCase().pipe(z.email({ error: "Email invalide" }));

export const registerSchema = z.object({
  firstName: name,
  lastName: name,
  email,
  // bcrypt ne lit que les 72 premiers octets : au-delà, la fin serait ignorée.
  password: z.string().min(8, { error: "8 caractères au minimum" }).max(72),
  phone: phoneSchema,
});
export type RegisterInput = z.infer<typeof registerSchema>;

// L'identifiant rendu par l'inscription, puis le code reçu par email.
const registrationId = z.uuid({ error: "Inscription expirée, recommencez." });
export const resendCodeSchema = z.object({ registrationId });
export const verifyCodeSchema = z.object({ registrationId, code: z.string().regex(/^\d{6}$/, { error: "Le code a 6 chiffres" }) });

// La connexion administrateur (12/12) : l'identifiant rendu par la connexion, puis le code reçu par email.
const loginId = z.uuid({ error: "Demande expirée, reconnectez-vous." });
export const resendLoginSchema = z.object({ loginId });
export const verifyLoginSchema = z.object({ loginId, code: z.string().regex(/^\d{6}$/, { error: "Le code a 6 chiffres" }) });

// Mot de passe oublié : l'email, puis le code et le nouveau mot de passe en une seule requête.
const resetId = z.uuid({ error: "Demande expirée, recommencez." });
export const forgotPasswordSchema = z.object({ email });
export const resendResetSchema = z.object({ resetId });
export const resetPasswordSchema = z.object({
  resetId,
  code: z.string().regex(/^\d{6}$/, { error: "Le code a 6 chiffres" }),
  newPassword: z.string().min(8, { error: "8 caractères au minimum" }).max(72),
});

// Pas de règle de force au login : elle s'applique à l'inscription seulement.
export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(72),
});

// Ni le rôle ni l'email : Zod retire les champs inconnus, ils ne peuvent pas passer.
export const updateMeSchema = z.object({
  // Bornes larges ici : un client doit avoir les deux (vérifié dans updateProfile), le personnel non.
  firstName: z.string().trim().max(80).optional(),
  lastName: z.string().trim().max(40).optional(),
  phone: phoneSchema.optional(),
  addressWilaya: z.enum(WILAYAS).nullable().optional(),
  addressCommune: z.string().trim().min(2).max(60).nullable().optional(),
  addressLine: z.string().trim().min(5).max(200).nullable().optional(),
  theme: z.enum(["light", "dark"]).optional(),
});

// Supprimer son compte (02/12) : le mot de passe, encore une fois.
export const deleteMeSchema = z.object({ password: z.string().min(1, { error: "Saisissez votre mot de passe" }).max(72) });

// Mon compte (15/11) : l'email et le mot de passe se changent à part du profil, et TOUJOURS en redonnant le mot
// de passe actuel. Même règle de force qu'à l'inscription (8 caractères, 72 au plus : bcrypt ignore la fin).
const currentPassword = z.string().min(1, { error: "Saisissez votre mot de passe actuel" }).max(72);

export const changePasswordSchema = z.object({
  currentPassword,
  newPassword: z.string().min(8, { error: "8 caractères au minimum" }).max(72),
});

export const changeEmailSchema = z.object({ currentPassword, email });
