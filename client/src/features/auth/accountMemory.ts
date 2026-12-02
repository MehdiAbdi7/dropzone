import { applyTheme, type Theme } from "@/lib/theme";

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

// À la connexion : le repère, et le thème du compte s'il en a choisi un.
export function rememberAccount(user: { theme?: Theme | null }) {
  try {
    localStorage.setItem(KEY, "1");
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
