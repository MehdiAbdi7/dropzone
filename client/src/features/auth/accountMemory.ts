import { applyTheme, type Theme } from "@/lib/theme";
import type { Role } from "@/types/api";

// Le cookie de connexion est illisible par la page (httpOnly, et c'est voulu). Ce repère, sans aucune donnée, dit
// seulement « un compte s'est connecté sur ce navigateur » : on ne demande le profil (pour son thème) que dans ce cas,
// pas à chaque visiteur.
const KEY = "dropzone-account";

export function hasAccountHere(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

// L'email du dernier compte d'employé (13/12) : le PC du magasin le propose au matin. Jamais celui d'un client ni du
// Gérant (le compte le plus sensible), et jamais un mot de passe. La déconnexion ne l'efface pas.
const STAFF_EMAIL = "dropzone-staff-email";

export function readStaffEmail(): string {
  try {
    return localStorage.getItem(STAFF_EMAIL) ?? "";
  } catch {
    return "";
  }
}

// À la connexion : le repère, et le thème du compte s'il en a choisi un.
export function rememberAccount(user: { role?: Role; email?: string; theme?: Theme | null }) {
  try {
    localStorage.setItem(KEY, "1");
    if (user.email && user.role !== "customer" && user.role !== "admin") localStorage.setItem(STAFF_EMAIL, user.email);
  } catch {
    // Sans stockage, le thème du compte ne sera repris qu'à la prochaine connexion.
  }
  if (user.theme) applyTheme(user.theme);
}

export function forgetAccount() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Rien à effacer.
  }
}
