"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { DownloadCloudIcon } from "@/components/ui/icons";
import { WARM_IDLE, subscribeWarm, warmState } from "@/lib/offline/catalog";
import { DOWNLOAD_IDLE, downloadBackOffice, downloadState, downloadedAt, downloadedBytes, subscribeDownload, type DownloadState } from "@/lib/offline/downloadAll";
import { useHydrated } from "@/lib/useHydrated";
import { useOnline } from "@/lib/useOnline";
import { useAdminRole } from "./AdminRoleContext";
import { downloadLine } from "./downloadLine";

// « Télécharger le back-office », dans le menu de l'avatar (10/12) : un seul bouton, avec où il en est, la date du dernier
// téléchargement et la place prise. Le téléchargement continue si le menu se ferme.
export default function DownloadItem() {
  const role = useAdminRole();
  const online = useOnline();
  const hydrated = useHydrated();
  const state: DownloadState = useSyncExternalStore(subscribeDownload, downloadState, () => DOWNLOAD_IDLE);
  const warm = useSyncExternalStore(subscribeWarm, warmState, () => WARM_IDLE);
  // Compté à l'ouverture du menu, puis à la fin d'un téléchargement.
  const [bytes, setBytes] = useState(0);
  useEffect(() => {
    if (!("caches" in window)) return;
    let alive = true;
    downloadedBytes()
      .then((size) => {
        if (alive) setBytes(size);
      })
      .catch((error) => console.warn("[hors ligne] taille inconnue :", error));
    return () => {
      alive = false;
    };
  }, [state.status]);
  if (!hydrated) return null;

  return (
    // Un seul bloc : dans le menu en deux colonnes du téléphone, la ligne d'état reste sous son bouton.
    <div>
      <button
        type="button"
        role="menuitem"
        disabled={state.status === "running" || !online}
        onClick={() => void downloadBackOffice(role)}
        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-semibold hover:bg-surface-2 disabled:opacity-60"
      >
        <DownloadCloudIcon size={18} />
        {/* Déjà téléchargé : le geste ne reprend que ce qui a changé. */}
        {downloadedAt() > 0 ? "Chercher les nouveautés" : "Télécharger le back-office"}
      </button>
      <p className="px-3 pb-1 pl-10 text-xs text-ink-muted" role="status">
        {downloadLine({ state, warm, at: downloadedAt(), bytes, online })}
      </p>
    </div>
  );
}
