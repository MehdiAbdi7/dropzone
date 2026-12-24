import { ChevronDownIcon } from "@/components/ui/icons";
import { wrapIndex } from "./colorViewerRules";

// Passer d'une variante à l'autre (24/12, demande de Mehdi) : « ‹ Variante 1 sur 5 › ». Une seule ligne, qu'il y en ait 2 ou 20, et une barre à
// part : en puces, le choix se confondait avec les caractéristiques. `byStorage` : le nom est un stockage (« 256 Go · 1 sur 2 »).
// Barre étroite (téléphone, carte double sur tablette) : « 1/5 », le CSS remplace « sur ».
export default function VariantStepper({ labels, byStorage, current, onPick }: { labels: string[]; byStorage: boolean; current: number; onPick: (index: number) => void }) {
  const arrow = (delta: 1 | -1) => (
    <button type="button" aria-label={delta < 0 ? "Variante précédente" : "Variante suivante"} onClick={() => onPick(wrapIndex(labels.length, current, delta))}>
      <ChevronDownIcon size={16} className={delta < 0 ? "rotate-90" : "-rotate-90"} />
    </button>
  );
  return (
    <div className="variant-stepper" role="group" aria-label="Choix de la variante">
      {arrow(-1)}
      <p aria-live="polite">
        {labels[current]}
        <span>
          {byStorage ? ` · ${current + 1}` : null}
          <span className="stepper-of"> sur </span>
          {labels.length}
        </span>
      </p>
      {arrow(1)}
    </div>
  );
}
