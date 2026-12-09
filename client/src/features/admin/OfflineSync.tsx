"use client";

import { useEffect, useSyncExternalStore } from "react";
import { api } from "@/lib/api";
import { useAppDispatch } from "@/lib/hooks";
import { registerServiceWorker } from "@/lib/offline/serviceWorker";
import { EMPTY_STATE, ensureDevice, flush, getState, refresh, subscribe } from "@/lib/offline/flush";

// Les ventes faites sans réseau (09/12), côté écran. Ce composant, toujours présent dans la barre du haut :
//  - donne son numéro au téléphone la première fois qu'il y a du réseau (H1, H2…) ;
//  - envoie tout seul les ventes gardées sur le téléphone, au retour du réseau, puis relit les listes ;
//  - affiche « N ventes en attente » tant qu'il en reste, et « à vérifier » pour celles que le serveur a refusées.
// Le vendeur ne fait rien : il n'y a aucun bouton « envoyer ».
const RETRY_MS = 30_000;

export default function OfflineSync() {
  const dispatch = useAppDispatch();
  const { waiting, problems } = useSyncExternalStore(subscribe, getState, () => EMPTY_STATE);

  useEffect(() => {
    // Après un envoi réussi, le stock, la caisse, l'historique et les listes ont bougé.
    const onSent = () => dispatch(api.util.invalidateTags(["Orders", "Stats", "Cash", "Products", "History", "Repairs", "TradeIns"]));
    const tick = async () => {
      await ensureDevice();
      await flush(onSent);
    };
    registerServiceWorker();
    refresh();
    tick();
    const timer = window.setInterval(tick, RETRY_MS);
    window.addEventListener("online", tick);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", tick);
    };
  }, [dispatch]);

  if (waiting === 0 && problems.length === 0) return null;
  return (
    <div className="flex shrink-0 items-center gap-1.5" role="status" aria-live="polite">
      {waiting > 0 ? (
        <span className="btn btn-small btn-pill cursor-default border border-blue-ink whitespace-nowrap" title="Ces ventes sont gardées sur ce téléphone et partent toutes seules dès que le réseau revient.">
          {/* Sur téléphone la barre est étroite : seulement le nombre, le texte complet reste pour les lecteurs d'écran. */}
          <span className="sm:hidden" aria-label={`${waiting} en attente`}>{waiting}</span>
          <span className="max-sm:hidden">
            Hors ligne : {waiting} {waiting > 1 ? "ventes en attente" : "vente en attente"}
          </span>
        </span>
      ) : null}
      {problems.length > 0 ? (
        <span
          className="btn btn-small btn-pill cursor-default border border-red whitespace-nowrap text-red"
          title={problems.map((problem) => `${problem.reference} : ${problem.message}`).join("\n")}
        >
          {problems.length} à vérifier
        </span>
      ) : null}
    </div>
  );
}
