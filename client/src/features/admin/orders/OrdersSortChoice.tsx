import { SORT_CHOICES, type OrdersSort } from "./ordersView";

// Le sens du tri des listes de commandes (06/12) : deux boutons toujours visibles, le choisi en pastille bleue,
// comme les onglets (`.segmented`). Un mot chacun (23/12) : « Récentes », « Anciennes ».
export default function OrdersSortChoice({ sort, onChange }: { sort: OrdersSort; onChange: (sort: OrdersSort) => void }) {
  return (
    <div role="group" aria-label="Trier par date" className="segmented">
      {SORT_CHOICES.map((choice) => (
        <button
          key={choice.value}
          type="button"
          aria-pressed={sort === choice.value}
          onClick={() => onChange(choice.value)}
        >
          {choice.label}
        </button>
      ))}
    </div>
  );
}
