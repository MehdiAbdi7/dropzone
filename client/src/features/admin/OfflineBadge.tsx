// La marque d'une vente ou d'une fiche faite sans réseau (09/12), à côté de son numéro : on comprend plus tard pourquoi elle
// porte un numéro « H ». L'infobulle donne l'heure de la vente et l'heure où le serveur l'a reçue.
const time = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Algiers" });

export default function OfflineBadge({ syncedAt, soldAt }: { syncedAt: string | null | undefined; soldAt: string }) {
  if (!syncedAt) return null;
  return (
    <span
      className="ml-2 rounded-full border border-[var(--admin-line)] px-2 py-0.5 align-middle text-xs font-semibold text-ink-muted"
      title={`Faite hors ligne à ${time(soldAt)}, reçue par le serveur à ${time(syncedAt)}`}
    >
      Hors ligne
    </span>
  );
}
