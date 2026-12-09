"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { DownloadCloudIcon } from "@/components/ui/icons";
import { WARM_IDLE, subscribeWarm, warmCatalog, warmState, warmedAt } from "@/lib/offline/catalog";
import { PHOTO_CACHE, photoSummary, photoUsage } from "@/lib/offline/photos";
import { useHydrated } from "@/lib/useHydrated";

// « Préparer le hors ligne », dans le menu de l'avatar (09/12) : relance à la main la tournée du catalogue (catégories, séries,
// modèles, appareils) et montre où elle en est, pour savoir si le téléphone est prêt avant une coupure. La tournée tourne
// aussi toute seule à l'ouverture du back-office, au plus toutes les 2 heures.
export default function OfflineCatalogItem() {
  const hydrated = useHydrated();
  const state = useSyncExternalStore(subscribeWarm, warmState, () => WARM_IDLE);
  // Compté à l'ouverture du menu, puis au début et à la fin d'une préparation.
  const [photos, setPhotos] = useState<string | null>(null);
  useEffect(() => {
    if (!("caches" in window)) return;
    let alive = true;
    caches
      .open(PHOTO_CACHE)
      .then(photoUsage)
      .then((usage) => {
        if (alive) setPhotos(photoSummary(usage));
      })
      .catch((error) => console.warn("[hors ligne] photos non comptées :", error));
    return () => {
      alive = false;
    };
  }, [state.status]);
  if (!hydrated) return null;

  const at = warmedAt();
  let line = "Pas encore préparé sur ce téléphone.";
  if (state.status === "running") line = state.total > 0 ? `Préparation… ${state.done} sur ${state.total} séries` : "Préparation…";
  else if (state.status === "partial") line = `Presque prêt : ${state.failed} lecture(s) manquée(s). Réessaie avec du réseau.`;
  else if (at > 0) line = `Prêt hors ligne, mis à jour à ${new Date(at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}.`;

  return (
    <>
      <button
        type="button"
        role="menuitem"
        disabled={state.status === "running"}
        onClick={() => void warmCatalog(true)}
        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-semibold hover:bg-surface-2 disabled:opacity-60"
      >
        <DownloadCloudIcon size={18} />
        Préparer le hors ligne
      </button>
      <p className="px-3 pb-1 pl-10 text-xs text-ink-muted">{line}</p>
      {photos ? <p className="px-3 pb-1 pl-10 text-xs text-ink-muted">{photos}</p> : null}
    </>
  );
}
