// L'interrupteur « Dispo » (26/12, demande de Mehdi) : allumé, seuls les produits en stock restent ; éteint, on voit tout.
export default function AvailableToggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="available-toggle" onClick={() => onChange(!on)}>
      <span className="available-knob" aria-hidden="true" />
      Dispo
    </button>
  );
}
