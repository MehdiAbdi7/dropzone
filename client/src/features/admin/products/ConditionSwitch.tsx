import { CONDITION_LABELS } from "@/config/catalog";
import { ConditionDot } from "@/features/admin/ui/ConditionBadge";
import type { Condition } from "@/types/api";

// Neuf scellé ou Occasion, en haut d'une feuille d'appareil.
export default function ConditionSwitch({ value, disabled = false, onChange }: { value: Condition; disabled?: boolean; onChange: (condition: Condition) => void }) {
  return (
    <div role="group" aria-label="État" className="segmented">
      {(["new", "refurbished"] as const).map((condition) => (
        <button key={condition} type="button" disabled={disabled} aria-pressed={value === condition} onClick={() => onChange(condition)}>
          <ConditionDot condition={condition} />
          {CONDITION_LABELS[condition]}
        </button>
      ))}
    </div>
  );
}
