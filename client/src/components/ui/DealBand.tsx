// Le ticket « Bonne affaire » (27/12, dessiné en vrai ticket le 28/12) : violet, réservé à ça. Il suit la variante, sans jamais
// couvrir une photo. `compact` : sur une carte, à la hauteur de la pastille d'état, à côté d'elle : la carte et sa photo ne changent pas.
export default function DealBand({ compact = false }: { compact?: boolean }) {
  return (
    <span className={compact ? "deal-ticket deal-compact" : "deal-ticket"}>
      <span className="deal-stub" aria-hidden="true">
        ★
      </span>
      <span className="deal-name">
        {/* Sur une carte étroite, « Affaire » seul tient à côté de « Occasion ». */}
        <span className="deal-long">Bonne </span>affaire
      </span>
    </span>
  );
}
