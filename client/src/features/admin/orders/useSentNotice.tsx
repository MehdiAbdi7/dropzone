"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckIcon, CloseIcon } from "@/components/ui/icons";
import type { SentNotice } from "./reservationStage";

const KEPT = "dz-message-envoi";

// Le message qui reste sur la page une fois la fenêtre fermée : huit secondes, ou jusqu'à la croix.
// Sans réseau, fermer la fenêtre recharge la page (Next ne peut pas lire la nouvelle adresse) : le message est
// aussi posé dans `sessionStorage`, et relu après ce rechargement.
export function useSentNotice() {
  const [notice, setNotice] = useState<SentNotice | null>(null);

  const dismiss = useCallback(() => {
    sessionStorage.removeItem(KEPT);
    setNotice(null);
  }, []);

  function show(next: SentNotice) {
    sessionStorage.setItem(KEPT, JSON.stringify(next));
    setNotice(next);
  }

  useEffect(() => {
    const kept = sessionStorage.getItem(KEPT);
    // Après l'affichage de la page : le serveur, lui, ne connaît pas `sessionStorage`.
    const timer = kept ? setTimeout(() => setNotice(JSON.parse(kept) as SentNotice), 0) : undefined;
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(dismiss, 8000);
    return () => clearTimeout(timer);
  }, [notice, dismiss]);

  const element = notice ? (
    <div role="status" className="fixed inset-x-3 top-20 z-50 !mt-0 mx-auto flex max-w-md items-start gap-3 rounded-xl border-2 border-blue bg-surface p-4 text-ink shadow-xl">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-blue text-white">
        <CheckIcon />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display font-bold">{notice.title}</span>
        <span className="block text-sm text-ink-muted">{notice.text}</span>
      </span>
      <button type="button" className="icon-btn -mr-2 -mt-2 shrink-0" aria-label="Fermer le message" onClick={dismiss}>
        <CloseIcon />
      </button>
    </div>
  ) : null;

  return { show, element };
}
