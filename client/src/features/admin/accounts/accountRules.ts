import { resetPasswordProblem } from "@/features/admin/customers/resetPassword";
import type { Role } from "@/types/api";

// La page Comptes (lot 7) : ce que le formulaire refuse tout de suite, en français, avant d'appeler l'API (qui
// refuserait de toute façon, avec les mêmes règles).

export type StaffRole = Exclude<Role, "customer">;

// Du plus haut au plus bas. Le libellé est ce que l'écran affiche ; la valeur est celle de la base.
export const STAFF_ROLES: StaffRole[] = ["admin", "store_manager", "order_manager", "seller", "technician"];
export const ROLE_LABELS: Record<StaffRole, string> = {
  admin: "Gérant",
  store_manager: "Magasin",
  order_manager: "Commandes",
  seller: "Vendeur",
  technician: "Technicien",
};

// Ce que chaque rôle fait, en une phrase (23/12) : le reflet court de la table d'accès (features/admin/access.ts).
export const ROLE_HINTS: Record<StaffRole, string> = {
  admin: "Tout le back-office, les prix d'achat et les comptes.",
  store_manager: "La caisse : vendre, échanger, prendre une réparation, remettre une réservation.",
  order_manager: "Les commandes du site : appeler, expédier, encaisser.",
  seller: "Vendre au comptoir et suivre les réparations.",
  technician: "L'atelier : réparer, et remettre en état les reprises.",
};

// Les rôles qu'on peut donner à un compte : jamais « admin », il n'y a qu'un Gérant (13/12).
// `seller` n'est plus proposé (16/12) : quatre comptes, Gérant, Magasin, Commandes, Technicien.
export const NEW_ROLES = ["store_manager", "order_manager", "technician"] as const;

// Vers quel rôle on peut changer un compte déjà créé, sauf le sien.
export function roleChoices(current: StaffRole): Exclude<StaffRole, "admin">[] {
  return NEW_ROLES.filter((role) => role !== current);
}

export type AccountInput = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: StaffRole;
  password: string;
};

// Ce qu'on envoie à l'API : sans téléphone s'il est vide (il est facultatif pour le personnel).
export type AccountPayload = Omit<AccountInput, "phone"> & { phone?: string };

export type AccountCheck = { ok: true; value: AccountPayload } | { ok: false; errors: Partial<Record<keyof AccountInput, string>> };

// Un email sans espace, avec un @ et un domaine pointé : la même exigence que l'API, sans prétendre tout valider.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Un numéro algérien (fixe ou mobile), comme à l'inscription : 0 puis 2 à 7, puis huit chiffres.
const PHONE = /^0[2-7]\d{8}$/;

// Les informations d'un compte : les mêmes à la création et à la modification.
export type Identity = { firstName: string; lastName: string; email: string; phone: string };

export type IdentityCheck = { ok: true; value: Identity } | { ok: false; errors: Partial<Record<keyof Identity, string>> };

export function validateIdentity(input: Identity): IdentityCheck {
  const errors: Partial<Record<keyof Identity, string>> = {};
  const email = input.email.trim();
  const phone = input.phone.replace(/[\s.-]/g, "");

  if (!EMAIL.test(email)) errors.email = "Saisissez un email valide, par exemple nom@exemple.dz.";
  if (phone !== "" && !PHONE.test(phone)) errors.phone = "Un numéro algérien, par exemple 0555 12 34 56 (facultatif).";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { firstName: input.firstName.trim(), lastName: input.lastName.trim(), email, phone } };
}

export function validateAccount(input: AccountInput): AccountCheck {
  const identity = validateIdentity(input);
  const errors: Partial<Record<keyof AccountInput, string>> = identity.ok ? {} : { ...identity.errors };
  if (!(NEW_ROLES as readonly string[]).includes(input.role)) errors.role = "Choisissez un rôle.";
  const passwordIssue = resetPasswordProblem(input.password);
  if (passwordIssue) errors.password = passwordIssue;

  if (!identity.ok || Object.keys(errors).length > 0) return { ok: false, errors };
  const { phone, ...person } = identity.value;
  return { ok: true, value: { ...person, role: input.role, password: input.password, ...(phone ? { phone } : {}) } };
}
