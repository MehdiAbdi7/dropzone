import Link from "next/link";
import { canAccess, canEdit } from "@/features/admin/access";
import type { ExchangeDone as Done } from "@/features/admin/api/exchangeApi";
import { useAdminRole } from "@/features/admin/AdminRoleContext";
import PaperButtons from "../documents/PaperButtons";
import OfflineNotice from "../OfflineNotice";
import DoneCard, { Notices } from "../sales/DoneCard";
import { differenceText } from "./exchange";

// L'échange est enregistré : le numéro du jour, ce que la caisse a reçu ou rendu, et la suite (fixer le
// prix de revente de la reprise, nouvel échange).
export default function ExchangeDone({ exchange, onNew }: { exchange: Done; onNew: () => void }) {
  const role = useAdminRole();
  return (
    <DoneCard
      title={`Échange ${exchange.reference} enregistré${exchange.offline ? " hors ligne" : ""}`}
      newLabel="Nouvel échange"
      onNew={onNew}
      documents={
        exchange.paper || !exchange.offline ? (
          <>
            {exchange.paper ? <PaperButtons paper={exchange.paper} /> : null}
            {/* Confirmé dès sa création : la facture est prête (lot 6). Hors ligne, elle n'existe pas encore. */}
            {exchange.offline ? null : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-full text-sm font-semibold sm:w-36">Facture</span>
                <Link href={`/admin/facture/${exchange.id}`} target="_blank" className="btn btn-secondary btn-small">
                  Ouvrir
                </Link>
              </div>
            )}
          </>
        ) : null
      }
      links={
        <>
          {/* Le prix d'une reprise se fixe par l'admin ; la commande se consulte. */}
          {canEdit(role, "/admin/reprises") ? (
            <Link href="/admin/reprises" className="btn btn-secondary">
              Fixer le prix de la reprise
            </Link>
          ) : null}
          {!exchange.offline && canAccess(role, "/admin/commandes") ? (
            <Link href={`/admin/commandes/${exchange.id}`} className="btn btn-secondary">
              Voir la commande
            </Link>
          ) : null}
        </>
      }
    >
      {exchange.offline ? (
        <OfflineNotice reference={exchange.reference} />
      ) : (
        <p>
          <strong className="font-display text-xl">{differenceText(exchange.difference)}</strong>
          {exchange.difference === 0 ? "." : ", enregistré dans le journal du jour."}
        </p>
      )}
      <p className="text-ink-muted">
        {canEdit(role, "/admin/reprises")
          ? "Le téléphone du client attend dans « Reprises à mettre en vente » : il n'est pas sur le site tant que tu n'as pas fixé son prix de revente."
          : "Le téléphone du client est mis de côté : il n'est pas sur le site tant que le gérant n'a pas fixé son prix de revente."}
      </p>
      <Notices notices={exchange.notices} />
    </DoneCard>
  );
}
