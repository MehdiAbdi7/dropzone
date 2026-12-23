import { ArrowRightIcon, CheckIcon, SearchIcon, WrenchIcon } from "@/components/ui/icons";
import type { RepairRow } from "@/features/admin/api/repairsApi";
import OfflineBadge from "@/features/admin/OfflineBadge";
import { formatPrice } from "@/lib/format";
import EmptyState from "@/features/admin/ui/EmptyState";
import Loading from "@/features/admin/ui/Loading";
import StepBadge from "@/features/admin/ui/StepBadge";
import { repairPosition, repairTone, type RepairStatus } from "./repairsView";

// Le badge d'une fiche : son étape et le rail du circuit, comme sur les commandes.
export function RepairBadge({ status, underWarranty }: { status: RepairStatus; underWarranty: boolean }) {
  return <StepBadge {...repairPosition(status, underWarranty)} tone={repairTone(status)} />;
}

// Le prix d'une fiche dans la liste : « Sous garantie » ou le devis quand il existe (rien tant qu'il n'est pas fixé).
const priceText = (repair: RepairRow) => (repair.underWarranty ? "Sous garantie" : repair.total > 0 ? formatPrice(repair.total) : "Devis à fixer");

// La liste des fiches : une carte par fiche sur téléphone et tablette, un tableau dès 1280 px, comme les commandes. Un clic
// ouvre la fenêtre de la fiche.
export default function RepairsTable({
  repairs,
  busy,
  empty,
  searching = false,
  showMoney = true,
  onOpen,
}: {
  repairs: RepairRow[] | undefined;
  busy: boolean;
  // Ce qui s'affiche quand il n'y a rien : un titre et une phrase.
  empty: { title: string; text: string };
  searching?: boolean;
  // Faux pour le technicien : l'argent du client n'est pas dans ses réponses.
  showMoney?: boolean;
  onOpen: (id: number) => void;
}) {
  if (!repairs) return <Loading />;
  if (repairs.length === 0) {
    return searching ? (
      <EmptyState icon={SearchIcon} title="Aucun résultat" text="Vérifiez le numéro, le nom ou le téléphone, ou regardez dans l'autre onglet." />
    ) : (
      <EmptyState icon={CheckIcon} {...empty} />
    );
  }
  return (
    <>
      {/* Téléphone et tablette : une carte par fiche, sur deux colonnes dès la tablette, comme les commandes. */}
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:hidden" aria-busy={busy}>
        {repairs.map((repair) => (
          <li key={repair.id}>
            <button type="button" onClick={() => onOpen(repair.id)} className="card flex h-full w-full items-center gap-3 p-3.5 text-left">
              <span className="admin-avatar" aria-hidden="true">
                <WrenchIcon size={18} />
              </span>
              <span className="min-w-0 flex-1 space-y-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate font-bold">{repair.deviceName}</span>
                  {showMoney ? <span className="shrink-0 text-sm font-bold tabular-nums">{priceText(repair)}</span> : null}
                </span>
                <span className="block truncate text-xs text-ink-muted">
                  <span className="font-semibold text-blue-ink">{repair.reference}</span> · {repair.fullName}
                  <OfflineBadge syncedAt={repair.offlineSyncedAt} soldAt={repair.createdAt} />
                </span>
                <span className="block pt-1">
                  <RepairBadge status={repair.status} underWarranty={repair.underWarranty} />
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="card hidden overflow-hidden xl:block" aria-busy={busy}>
        <table className="admin-table">
          <thead>
            <tr>
              <th scope="col">Fiche</th>
              <th scope="col">Appareil</th>
              <th scope="col">Client</th>
              <th scope="col">Étape</th>
              {showMoney ? (
                <th scope="col" className="text-right">
                  Prix
                </th>
              ) : null}
              <th scope="col">
                <span className="sr-only">Action</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {repairs.map((repair) => (
              // La ligne entière se clique à la souris ; le bouton « Voir » sert au clavier.
              <tr key={repair.id} onClick={() => onOpen(repair.id)}>
                <td>
                  <span className="font-display font-bold text-blue-ink">{repair.reference}</span>
                  <OfflineBadge syncedAt={repair.offlineSyncedAt} soldAt={repair.createdAt} />
                </td>
                <td className="font-semibold">{repair.deviceName}</td>
                <td>
                  <span className="block font-semibold">{repair.fullName}</span>
                  <span className="block text-xs text-ink-muted tabular-nums">{repair.phone}</span>
                </td>
                <td>
                  <RepairBadge status={repair.status} underWarranty={repair.underWarranty} />
                </td>
                {showMoney ? <td className="text-right font-bold tabular-nums">{priceText(repair)}</td> : null}
                <td className="text-right">
                  <button
                    type="button"
                    className="btn btn-secondary btn-small gap-1.5"
                    aria-label={`Voir la fiche ${repair.reference}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onOpen(repair.id);
                    }}
                  >
                    Voir
                    <ArrowRightIcon size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
