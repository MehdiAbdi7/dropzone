import Link from "next/link";
import { canAccess } from "@/features/admin/access";
import type { SaleDone as Done } from "@/features/admin/api/salesApi";
import { useAdminRole } from "@/features/admin/AdminRoleContext";
import { formatPrice } from "@/lib/format";
import PaperButtons from "../documents/PaperButtons";
import OfflineNotice from "../OfflineNotice";
import DoneCard, { Notices } from "./DoneCard";

// La vente est encaissée : le numéro du jour, le total, et la suite (voir la commande, nouvelle vente).
export default function SaleDone({ sale, onNew }: { sale: Done; onNew: () => void }) {
  const role = useAdminRole();
  const order = !sale.offline && canAccess(role, "/admin/commandes");
  return (
    <DoneCard
      title={`Vente ${sale.reference} ${sale.offline ? "enregistrée hors ligne" : "encaissée"}`}
      newLabel="Nouvelle vente"
      onNew={onNew}
      documents={
        sale.paper || !sale.offline ? (
          <>
            {sale.paper ? <PaperButtons paper={sale.paper} /> : null}
            {/* Confirmé dès sa création : la facture est prête (lot 6). Hors ligne, elle n'existe pas encore. */}
            {sale.offline ? null : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-full text-sm font-semibold sm:w-36">Facture</span>
                <Link href={`/admin/facture/${sale.id}`} target="_blank" className="btn btn-secondary btn-small">
                  Ouvrir
                </Link>
              </div>
            )}
          </>
        ) : null
      }
      links={
        // La page Commandes n'est pas pour le vendeur (lot 7).
        order ? (
          <Link href={`/admin/commandes/${sale.id}`} className="btn btn-secondary">
            Voir la commande
          </Link>
        ) : null
      }
    >
      {sale.offline ? (
        <OfflineNotice reference={sale.reference} />
      ) : (
        <>
          <p className="font-display text-3xl font-bold tabular-nums">{formatPrice(sale.total)}</p>
          <p className="text-sm text-ink-muted">Encaissés, enregistrés dans le journal du jour.</p>
        </>
      )}
      <Notices notices={sale.notices} />
    </DoneCard>
  );
}
