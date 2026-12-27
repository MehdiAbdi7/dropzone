// « Bonne affaire » (27/12) : la variante passe en tête des derniers arrivages et porte son bandeau violet partout.
export default function DealToggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" className="deal-toggle" aria-pressed={on} onClick={() => onChange(!on)}>
      <span className="deal-toggle-mark" aria-hidden="true">★</span>
      <span className="min-w-0 text-left">
        <span className="block font-semibold">Bonne affaire</span>
        <span className="block text-xs text-ink-muted [@media(min-width:768px)_and_(max-height:830px)]:hidden">En tête des derniers arrivages, avec son bandeau.</span>
      </span>
    </button>
  );
}
