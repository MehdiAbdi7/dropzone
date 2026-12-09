import { forgetKeptPin } from "@/features/admin/costs/offlinePin";
import { forgetCatalog } from "./catalog";

// Le service worker du back-office (public/sw.js), seulement en production : en développement il garderait des fichiers
// périmés et fausserait ce qu'on regarde.
export function registerServiceWorker(): void {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("/sw.js").catch((error) => console.error("[hors ligne] service worker impossible :", error));
}

// À la déconnexion ou au changement de compte : les pages et le catalogue gardés pour le hors ligne sont oubliés (un
// téléphone prêté n'en garde rien).
export async function forgetOfflineCaches(): Promise<void> {
  await forgetCatalog();
  forgetKeptPin();
  if ("caches" in window) await caches.delete("dropzone-admin-v4");
}
