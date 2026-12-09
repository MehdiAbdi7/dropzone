"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { InstallIcon } from "@/components/ui/icons";
import { canInstallNow, install, isInstalled, manualSteps, subscribeInstall } from "@/lib/offline/install";
import { useHydrated } from "@/lib/useHydrated";

// Le bouton « Installer » de la barre du haut (09/12), là tant que le back-office n'est pas installé, sur téléphone comme sur
// ordinateur. Chrome et Edge (Android, Windows, Mac) : un seul clic installe tout, sans étape. Safari sur iPhone n'offre aucun
// moyen de le faire depuis le site (Apple le réserve à son menu Partager) : le clic ouvre alors une bulle qui montre ce geste.
// Une fois installé, on ouvre toujours DropZone par son icône : sur iPhone l'application a ses propres données (session, file
// des ventes), séparées de Safari.
export default function InstallHint() {
  const hydrated = useHydrated();
  // Le navigateur peut prévenir plus tard qu'on peut installer : on relit à chaque changement.
  const oneClick = useSyncExternalStore(subscribeInstall, canInstallNow, () => false);
  const [steps, setSteps] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!steps) return;
    const onPointer = (event: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setSteps(false);
    };
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, [steps]);

  // Rien pendant l'hydratation (le serveur ne connaît pas l'écran) ni une fois installé.
  if (!hydrated || isInstalled()) return null;

  async function onClick() {
    if (oneClick && (await install()) === "done") return;
    setSteps((value) => !value);
  }

  return (
    <div ref={boxRef} className="relative">
      <button type="button" className="icon-btn" aria-label="Installer l'application" title="Installer l'application" aria-expanded={steps} onClick={onClick}>
        <InstallIcon size={18} />
      </button>
      {steps ? (
        <div
          role="dialog"
          aria-label="Installer l'application"
          className="absolute right-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] space-y-2 rounded-2xl border border-[var(--admin-line)] bg-surface p-4 text-sm shadow-xl"
        >
          <p>{manualSteps(navigator.userAgent)}</p>
          <p className="text-ink-muted">Ouvre ensuite toujours DropZone par son icône.</p>
        </div>
      ) : null}
    </div>
  );
}
