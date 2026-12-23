// L'attente d'une page ou d'un bloc (23/12) : un anneau aux couleurs du logo et un mot, au milieu. Pas de squelettes au
// back-office (02/12).
export default function Loading({ label = "Chargement…" }: { label?: string }) {
  return (
    <p role="status" className="loading">
      <span className="loading-ring" aria-hidden="true" />
      {label}
    </p>
  );
}
