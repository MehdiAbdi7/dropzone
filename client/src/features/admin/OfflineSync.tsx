"use client";

import { AlertIcon, RefreshIcon } from "@/components/ui/icons";
import { useEffect, useState, useSyncExternalStore } from "react";
import PendingList from "@/features/admin/PendingList";
import EditDialog from "@/features/admin/products/EditDialog";
import { useMeQuery } from "@/features/auth/authApi";
import { api } from "@/lib/api";
import { useAppDispatch } from "@/lib/hooks";
import { warmPdf } from "@/lib/documents/pdf";
import { useAdminRole } from "@/features/admin/AdminRoleContext";
import { keepOrders, keepRepairs } from "@/lib/offline/catalog";
import { refreshParts } from "@/lib/offline/downloadAll";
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
  const role = useAdminRole();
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
      keepRepairs(role);
      keepOrders(role);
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
      keepScreens(role);
      await refresh();
      await tick();
      // Les réparations en cours, pour les consulter sans réseau.
      await keepRepairs(role);
      await keepOrders(role);
      // Ce qu'il y a à télécharger et son vrai poids aujourd'hui : la fenêtre du menu s'ouvre avec les bons chiffres.
      refreshParts(role).catch((error) => console.warn("[hors ligne] état inconnu :", error));
      // La bibliothèque des PDF, pour télécharger un ticket sans réseau.
      warmPdf().catch(() => undefined);
      // Le catalogue et ses photos ne se téléchargent JAMAIS tout seuls (10/12) : la bande passante des photos coûte des
      // crédits Cloudinary. C'est le bouton « Télécharger le back-office » du menu (DownloadWindow).
    })();
    const timer = window.setInterval(tick, RETRY_MS);
    // Au retour du réseau : les ventes gardées partent, et les images qui n'ont pas pu charger (le logo) se redemandent.
    const onOnline = () => {
      tick();
      keepScreens(role);
      keepRepairs(role);
      keepOrders(role);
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
  }, [dispatch, userId, role]);

  const total = waiting + others + problems.length;
  if (total === 0) return null;
  // Un seul bouton, du même style que la cloche (10/12, demande de Mehdi) : son compteur additionne tout, le détail est
  // dans la fenêtre. Un envoi qui attend simplement : l'icône d'envoi ; quelque chose à regarder : le triangle rouge.
  const wrong = problems.length > 0 || others > 0;
  const label = [
    waiting > 0 ? `${waiting} en attente d'envoi` : "",
    others > 0 ? `${others} d'un autre compte` : "",
    problems.length > 0 ? `${problems.length} à vérifier` : "",
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <div className="flex shrink-0 items-center" role="status" aria-live="polite">
      <button type="button" className="icon-btn" aria-label={label} title={label} onClick={() => setOpen(true)}>
        {wrong ? <AlertIcon size={18} className="text-red" /> : <RefreshIcon size={18} />}
        <span aria-hidden="true" className="icon-btn__badge">
          {total}
        </span>
      </button>
      <EditDialog open={open} title="Gardées sur ce téléphone" size="md" closeLabel="Fermer" onClose={() => setOpen(false)}>
        {open ? <PendingList scope="all" /> : null}
      </EditDialog>
    </div>
  );
}
