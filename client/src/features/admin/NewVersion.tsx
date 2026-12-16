"use client";

import { useEffect, useState } from "react";

// Le rechargement automatique ne se fait qu'une fois par minute : jamais de boucle.
const RELOADED_KEY = "dz-version-reload";

// Le service worker (public/sw.js) a montré une ancienne copie de la page, puis a vu que le site a changé depuis (16/12).
// Si on n'a encore rien touché, la page se recharge seule ; sinon un bouton le propose, pour ne pas effacer une saisie.
export default function NewVersion() {
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let touched = false;
    const onTouch = () => (touched = true);
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type !== "new-version") return;
      const last = Number(sessionStorage.getItem(RELOADED_KEY) ?? 0);
      if (touched || Date.now() - last < 60_000) return setWaiting(true);
      sessionStorage.setItem(RELOADED_KEY, String(Date.now()));
      window.location.reload();
    };
    window.addEventListener("pointerdown", onTouch);
    window.addEventListener("keydown", onTouch);
    navigator.serviceWorker.addEventListener("message", onMessage);
    navigator.serviceWorker.startMessages();
    navigator.serviceWorker.controller?.postMessage({ type: "check-version" });
    return () => {
      window.removeEventListener("pointerdown", onTouch);
      window.removeEventListener("keydown", onTouch);
      navigator.serviceWorker.removeEventListener("message", onMessage);
    };
  }, []);

  if (!waiting) return null;
  return (
    // Au-dessus de la barre du bas sur téléphone.
    <div role="status" className="card fixed inset-x-3 bottom-24 z-50 flex items-center gap-3 p-3 lg:inset-x-auto lg:right-6 lg:bottom-6">
      <p className="min-w-0 flex-1 text-sm font-semibold">Une nouvelle version est arrivée.</p>
      <button type="button" className="btn btn-primary btn-small shrink-0" onClick={() => window.location.reload()}>
        Recharger
      </button>
    </div>
  );
}
