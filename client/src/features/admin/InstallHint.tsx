"use client";

import { useState, useSyncExternalStore } from "react";
import { InstallIcon } from "@/components/ui/icons";
import { canInstallNow, install, isInstalled, manualSteps, subscribeInstall } from "@/lib/offline/install";
import { useHydrated } from "@/lib/useHydrated";

// « Installer l'application », dans le menu de l'avatar (09/12), tant que le back-office n'est pas installé, sur téléphone comme
// sur ordinateur. Chrome et Edge (Android, Windows, Mac) : un seul clic installe tout, sans étape. Safari sur iPhone n'offre
// aucun moyen de le faire depuis le site (Apple le réserve à son menu Partager) : le clic montre alors ce geste.
// Une fois installé, on ouvre toujours DropZone par son icône : sur iPhone l'application a ses propres données (session, file
// des ventes), séparées de Safari.
export default function InstallHint({ onDone }: { onDone: () => void }) {
  const hydrated = useHydrated();
  // Le navigateur peut prévenir plus tard qu'on peut installer : on relit à chaque changement.
  const oneClick = useSyncExternalStore(subscribeInstall, canInstallNow, () => false);
  const [steps, setSteps] = useState(false);

  // Rien pendant l'hydratation (le serveur ne connaît pas l'écran) ni une fois installé.
  if (!hydrated || isInstalled()) return null;

  async function onClick() {
    if (oneClick && (await install()) === "done") return onDone();
    setSteps((value) => !value);
  }

  return (
    <>
      <button
        type="button"
        role="menuitem"
        onClick={onClick}
        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-semibold hover:bg-surface-2"
      >
        <InstallIcon size={18} />
        Installer l&apos;application
      </button>
      {steps ? <p className="rounded-lg bg-surface-2 px-3 py-2 text-xs">{manualSteps(navigator.userAgent)} Ouvre ensuite DropZone par son icône.</p> : null}
    </>
  );
}
