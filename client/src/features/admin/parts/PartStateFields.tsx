"use client";

export type PartStateValue = { salvaged: boolean; compatible: boolean; health: string };

// L'état d'une pièce (14/12) : neuve ou récupérée, d'origine ou compatible, et la santé pour une batterie. Le même bloc à
// la création d'une pièce et au démontage (où la pièce est forcément récupérée : `salvagedOnly`).
export default function PartStateFields({
  value,
  onChange,
  battery,
  salvagedOnly = false,
}: {
  value: PartStateValue;
  onChange: (value: PartStateValue) => void;
  // La pièce est une batterie : on demande sa santé.
  battery: boolean;
  salvagedOnly?: boolean;
}) {
  const set = (next: Partial<PartStateValue>) => onChange({ ...value, ...next });
  return (
    <div className="flex flex-wrap items-center gap-2">
      {salvagedOnly ? null : (
        <div role="group" aria-label="Neuve ou récupérée" className="segmented">
          <button type="button" aria-pressed={!value.salvaged} onClick={() => set({ salvaged: false })}>
            Neuve
          </button>
          <button type="button" aria-pressed={value.salvaged} onClick={() => set({ salvaged: true })}>
            Récupérée
          </button>
        </div>
      )}
      <div role="group" aria-label="Origine de la pièce" className="segmented">
        <button type="button" aria-pressed={!value.compatible} onClick={() => set({ compatible: false })}>
          D&apos;origine
        </button>
        <button type="button" aria-pressed={value.compatible} onClick={() => set({ compatible: true })}>
          Compatible
        </button>
      </div>
      {battery ? (
        <label className="flex items-center gap-2 text-sm font-semibold">
          Santé (%)
          <input className="input w-20" inputMode="numeric" maxLength={3} value={value.health} onChange={(event) => set({ health: event.target.value.replace(/\D/g, "") })} />
        </label>
      ) : null}
    </div>
  );
}
