"use client";

import { useEffect, useState } from "react";
import { useHydrated } from "@/lib/useHydrated";

// L'invitation à installer le back-office sur l'écran d'accueil (09/12). Une fois installé, on l'ouvre toujours par son icône :
// il s'ouvre sur la vente, tient mieux en mémoire et marche sans réseau. Sur iPhone l'application installée a ses propres
// données (session, file des ventes) : il ne faut pas mélanger Safari et l'icône, d'où la consigne.
const DISMISSED = "dropzone-install-dismissed";

type InstallEvent = Event & { prompt: () => Promise<void> };

export default function InstallHint() {
  const hydrated = useHydrated();
  // Android et Chrome : le navigateur prévient quand l'installation est possible, et on la lance d'un bouton.
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  // Rien pendant l'hydratation (le serveur ne connaît ni l'écran ni le navigateur), ni une fois installé ou refusé.
  if (!hydrated || dismissed || localStorage.getItem(DISMISSED)) return null;
  const installed =
    window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  // iPhone et iPad : pas d'événement d'installation, seulement le menu Partager de Safari.
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  if (installed || (!ios && !prompt)) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISSED, "1");
    setDismissed(true);
  };

  return (
    <section aria-label="Installer l'application" className="card mb-4 flex flex-wrap items-center gap-3 p-4">
      <p className="min-w-0 flex-1 text-sm">
        <strong>Installe l&apos;application.</strong>{" "}
        {ios ? "Dans Safari, touche Partager puis « Sur l'écran d'accueil »." : "Elle s'ouvre sur la vente et marche même sans réseau."}{" "}
        Ouvre ensuite toujours DropZone par son icône, pas par le navigateur.
      </p>
      {prompt ? (
        <button
          type="button"
          className="btn btn-primary btn-small"
          onClick={async () => {
            await prompt.prompt();
            dismiss();
          }}
        >
          Installer
        </button>
      ) : null}
      <button type="button" className="btn btn-secondary btn-small" onClick={dismiss}>
        Plus tard
      </button>
    </section>
  );
}
