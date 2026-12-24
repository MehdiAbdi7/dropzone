import type { Variant } from "@/types/api";
import { ChoiceChip, ChoiceRow } from "./ChoiceRow";
import { nameUnits } from "./variantNames";
import VariantStepper from "./VariantStepper";

// Au-delà, les puces de stockage prendraient trop de lignes.
const MOST_CHIPS = 4;

// Le choix d'un appareil parmi plusieurs, dans l'en-tête de sa fiche (24/12, demandes de Mehdi). Leurs noms : nameUnits. Un stockage se choisit
// par ses puces, comme sur un neuf ; des « Variante n », ou plus de quatre stockages, par le sélecteur des cartes, sur une seule ligne.
export default function UnitPicker({ units, current, onPick }: { units: Variant[]; current: number; onPick: (index: number) => void }) {
  const { byStorage, labels } = nameUnits(units);
  return (
    <ChoiceRow title={byStorage ? "Choisissez le stockage" : "Choisissez la variante"}>
      {!byStorage || units.length > MOST_CHIPS ? (
        <VariantStepper labels={labels} byStorage={byStorage} current={current} onPick={onPick} />
      ) : (
        units.map((unit, index) => (
          <ChoiceChip key={unit.reference} label={labels[index]} chosen={index === current} stock={unit.condition === "new" ? unit.stock : undefined} onPick={() => onPick(index)} />
        ))
      )}
    </ChoiceRow>
  );
}
