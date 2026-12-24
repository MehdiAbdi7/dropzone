import RemoveFilter from "./RemoveFilter";

// Un filtre à quelques valeurs, toutes visibles : le sélecteur en pilule. Son nom ne s'écrit que dans le bloc et la fenêtre
// (shop-filters.css).
export default function SegmentedFilter<T extends string>({
  label,
  name,
  options,
  value,
  onChange,
  onRemove,
}: {
  label: string;
  name: string;
  options: readonly { value: T; label: string; disabled?: boolean }[];
  // `null` : rien n'est allumé.
  value: T | null;
  onChange: (value: T) => void;
  onRemove?: () => void;
}) {
  return (
    <div className="filter-group">
      <div className="filter-group-head">
        <span className="filter-label">{label}</span>
        {onRemove ? <RemoveFilter label={label} onRemove={onRemove} /> : null}
      </div>
      <div role="group" aria-label={name} className="segmented">
        {options.map((option) => (
          <button key={option.value} type="button" aria-pressed={value === option.value} disabled={option.disabled} onClick={() => value !== option.value && onChange(option.value)}>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
