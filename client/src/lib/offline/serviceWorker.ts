import { forgetKeptPin } from "@/features/admin/costs/offlinePin";
import type { Role } from "@/types/api";
import { clearDrafts } from "../useStoredState";
import { forgetCatalog } from "./catalog";
import { workScreensFor } from "./download";

// Le service worker du back-office (public/sw.js), seulement en production : en développement il garderait des fichiers
// périmés et fausserait ce qu'on regarde.
export function registerServiceWorker(): void {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("/sw.js").catch((error) => console.error("[hors ligne] service worker impossible :", error));
}

// Demande au service worker de (re)garder les écrans de travail du rôle, ceux qui marchent sans réseau. Sans réseau, il garde ce qu'il avait.
export function keepScreens(role: Role): void {
  if (!("serviceWorker" in navigator) || !navigator.onLine) return;
  navigator.serviceWorker.ready.then((registration) => registration.active?.postMessage({ type: "keep-screens", screens: workScreensFor(role) })).catch(() => undefined);
}

// Le nom du cache de public/sw.js.
export const ADMIN_CACHE = "dropzone-admin-v7";

// À la déconnexion ou au changement de compte : les pages et le catalogue gardés pour le hors ligne sont oubliés (un
// téléphone prêté n'en garde rien).
export async function forgetOfflineCaches(): Promise<void> {
  await forgetCatalog();
  forgetKeptPin();
  // Les saisies gardées du comptoir portent des noms de clients.
  clearDrafts();
  if ("caches" in window) await caches.delete(ADMIN_CACHE);
}
