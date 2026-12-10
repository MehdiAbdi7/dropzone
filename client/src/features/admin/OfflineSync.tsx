"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import PendingList from "@/features/admin/PendingList";
import EditDialog from "@/features/admin/products/EditDialog";
import { useMeQuery } from "@/features/auth/authApi";
import { api } from "@/lib/api";
import { useAppDispatch } from "@/lib/hooks";
import { warmPdf } from "@/lib/documents/pdf";
import { keepOrders, keepRepairs } from "@/lib/offline/catalog";
import { retryBrokenImages } from "@/lib/offline/images";
import { getUser, saveUser } from "@/lib/offline/queue";
import { forgetOfflineCaches, keepScreens, registerServiceWorker } from "@/lib/offline/serviceWorker";
import { EMPTY_STATE, ensureDevice, flush, getState, refresh, subscribe } from "@/lib/offline/flush";

// Les ventes faites sans réseau (09/12), côté écran. Ce composant, toujours présent dans la barre du haut :
//  - donne son numéro au téléphone la première fois qu'il y a du réseau (H1, H2…) ;
//  - envoie tout seul les ventes gardées sur le téléphone, au retour du réseau, puis relit les listes ;
//  - affiche « N ventes en attente » tant qu'il en reste, et « à vérifier » pour celles que le serveur a refusées ; un clic
//    sur l'un de ces compteurs montre la liste.
// Le vendeur ne fait rien : il n'y a aucun bouton « envoyer ».
const RETRY_MS = 30_000;

export default function OfflineSync() {
  const dispatch = useAppDispatch();
  const { waiting, others, problems } = useSyncExternalStore(subscribe, getState, () => EMPTY_STATE);
  // Le compte connecté : chaque vente en file lui est liée, et elle ne part que sous ce compte.
  const { data: me } = useMeQuery();
  const userId = me?.id;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    registerServiceWorker();
    // Sans réseau, le compte connecté reste inconnu (`userId`) : la file se lit quand même, avec le dernier compte noté.
    refresh().catch((error) => console.error("[hors ligne] file illisible :", error));
  }, []);

  useEffect(() => {
    if (userId === undefined) return;
    // Après un envoi réussi, le stock, la caisse, l'historique et les listes ont bougé.
    const onSent = () => {
      dispatch(api.util.invalidateTags(["Orders", "Stats", "Cash", "Products", "History", "Repairs", "TradeIns"]));
      // Les fiches envoyées ont maintenant leur numéro : la copie du téléphone suit.
      keepRepairs();
      keepOrders();
    };
    const tick = async () => {
      await ensureDevice();
      await flush(onSent);
    };
    // Un autre compte sur ce téléphone : le catalogue gardé pour le hors ligne est celui de l'ancien, on l'oublie.
    (async () => {
      const before = await getUser();
      if (before !== userId) {
        if (before !== null) await forgetOfflineCaches();
        await saveUser(userId);
      }
      // Après l'oubli ci-dessus, jamais avant : les écrans sont gardés pour le compte d'aujourd'hui.
      keepScreens();
      await refresh();
      await tick();
      // Les réparations en cours, pour les consulter sans réseau.
      await keepRepairs();
      await keepOrders();
      // La bibliothèque des PDF, pour télécharger un ticket sans réseau.
      warmPdf().catch(() => undefined);
      // Le catalogue et ses photos ne se téléchargent JAMAIS tout seuls (10/12) : la bande passante des photos coûte des
      // crédits Cloudinary. C'est le bouton « Télécharger le back-office » du menu (DownloadItem).
    })();
    const timer = window.setInterval(tick, RETRY_MS);
    // Au retour du réseau : les ventes gardées partent, et les images qui n'ont pas pu charger (le logo) se redemandent.
    const onOnline = () => {
      tick();
      keepScreens();
      keepRepairs();
      keepOrders();
      window.setTimeout(retryBrokenImages, 500);
    };
    window.addEventListener("online", onOnline);
    // Un geste mis en file alors que le réseau est là (il attendait derrière un autre) : on envoie sans attendre.
    window.addEventListener("dropzone-flush", tick);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("dropzone-flush", tick);
    };
  }, [dispatch, userId]);

  if (waiting === 0 && others === 0 && problems.length === 0) return null;
  return (
    <div className="flex shrink-0 items-center gap-1.5" role="status" aria-live="polite">
      {waiting > 0 ? (
        <button type="button" onClick={() => setOpen(true)} className="btn btn-small btn-pill border border-blue-ink whitespace-nowrap" title="Ces ventes sont gardées sur ce téléphone et partent toutes seules dès que le réseau revient.">
          {/* Sur téléphone la barre est étroite : seulement le nombre, le texte complet reste pour les lecteurs d'écran. */}
          <span className="sm:hidden" aria-label={`${waiting} en attente`}>{waiting}</span>
          <span className="max-sm:hidden">
            Hors ligne : {waiting} {waiting > 1 ? "ventes en attente" : "vente en attente"}
          </span>
        </button>
      ) : null}
      {others > 0 ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="btn btn-small btn-pill border border-red whitespace-nowrap text-red"
          title="Ces ventes ont été faites avec un autre compte. Elles partiront quand ce compte se reconnectera sur ce téléphone."
        >
          {others} d&apos;un autre compte
        </button>
      ) : null}
      {problems.length > 0 ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="btn btn-small btn-pill border border-red whitespace-nowrap text-red"
          title={problems.map((problem) => `${problem.reference} : ${problem.message}`).join("\n")}
        >
          {/* Sur téléphone la barre est étroite : le nombre et « ! », le texte complet reste pour les lecteurs d'écran. */}
          <span className="sm:hidden" aria-label={`${problems.length} à vérifier`}>{problems.length} !</span>
          <span className="max-sm:hidden">{problems.length} à vérifier</span>
        </button>
      ) : null}
      <EditDialog open={open} title="Gardées sur ce téléphone" size="md" closeLabel="Fermer" onClose={() => setOpen(false)}>
        {open ? <PendingList scope="all" /> : null}
      </EditDialog>
    </div>
  );
}
