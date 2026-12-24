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
  // `short` : le nom quand la place est comptée. `count` : combien de résultats, écrit seulement où il y a la place.
  options: readonly { value: T; label: string; short?: string; count?: number; disabled?: boolean }[];
  value: T;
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
            {option.short ? (
              <>
                <span className="filter-long">{option.label}</span>
                <span className="filter-short">{option.short}</span>
              </>
            ) : (
              option.label
            )}
            {option.count === undefined ? null : <span className="segmented-count">{option.count}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
