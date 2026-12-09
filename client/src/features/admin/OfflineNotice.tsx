// Le message d'une vente, d'un échange, d'une commande ou d'une fiche gardée sur le téléphone faute de réseau (09/12).
// Le numéro est déjà le bon, définitif : le client peut le noter, il servira au suivi dès l'envoi.
export default function OfflineNotice({ reference }: { reference: string }) {
  return (
    <p className="rounded-md bg-surface-2 p-3" role="note">
      Enregistré hors ligne : numéro <strong className="font-display tabular-nums">{reference}</strong>, à donner au client. Il est gardé
      sur ce téléphone et part tout seul dès que le réseau revient. La facture, le bon et le suivi du client marcheront à ce moment-là.
    </p>
  );
}
