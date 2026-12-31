// L'interrupteur « En stock uniquement » (26/12, nom du 27/12, demandes de Mehdi) : allumé, seuls les produits en stock restent ; éteint, on voit tout.
export default function AvailableToggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="available-toggle" onClick={() => onChange(!on)}>
      <span className="available-knob" aria-hidden="true" />
      {/* Sur un très petit téléphone, à côté de l'usage, le second mot n'a pas la place. */}
      <span>
        En stock<span className="only max-[359px]:hidden"> uniquement</span>
      </span>
    </button>
  );
}
