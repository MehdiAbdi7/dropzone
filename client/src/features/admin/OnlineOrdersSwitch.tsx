"use client";

import { errorMessage } from "@/lib/errors";
import { useOnlineOrdersQuery } from "@/features/orders/ordersApi";
import { useSaveOnlineOrdersPauseMutation } from "./api/storeApi";
import { PauseIcon, PlayIcon } from "@/components/ui/icons";

// La pause des commandes en ligne (09/12) : quand la connexion du magasin tombe, on arrête les commandes du site pour
// ne pas vendre deux fois un appareil pendant que le comptoir note ses ventes. Deux formes du même interrupteur :
//  - « bar » : une pastille rouge dans la barre du haut, visible seulement pendant la pause, un clic la lève ;
//  - « menu » : la ligne du menu de l'avatar, qui pose ou lève la pause.
// Le serveur refuse de toute façon les commandes en pause : ce composant ne fait que la poser et l'afficher.
export default function OnlineOrdersSwitch({ variant, onDone }: { variant: "bar" | "menu"; onDone?: () => void }) {
  // Relue chaque minute : une pause posée depuis un autre téléphone apparaît sans recharger la page.
  const { data } = useOnlineOrdersQuery(undefined, { pollingInterval: 60_000 });
  const [save, { isLoading, error }] = useSaveOnlineOrdersPauseMutation();
  const paused = data?.paused === true;

  async function toggle() {
    await save({ paused: !paused });
    onDone?.();
  }

  if (variant === "bar") {
    if (!paused) return null;
    return (
      <button
        type="button"
        onClick={toggle}
        disabled={isLoading}
        title="Les commandes du site sont arrêtées. Cliquer pour les reprendre."
        className="btn btn-small btn-pill shrink-0 border border-red whitespace-nowrap text-red"
      >
        {/* Sur téléphone la barre est étroite : le mot « Pause » seul, le titre complet reste dans l'infobulle. */}
        <span className="sm:hidden">Pause</span>
        <span className="max-sm:hidden">Commandes en pause</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        role="menuitem"
        onClick={toggle}
        disabled={isLoading || data === undefined}
        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-semibold hover:bg-surface-2"
      >
        {paused ? <PlayIcon size={18} className="shrink-0" /> : <PauseIcon size={18} className="shrink-0" />}
        {paused ? "Reprendre les commandes en ligne" : "Mettre les commandes en ligne en pause"}
      </button>
      {error ? (
        <p role="alert" className="px-3 pb-1 text-xs text-red">
          {errorMessage(error)}
        </p>
      ) : null}
    </>
  );
}
