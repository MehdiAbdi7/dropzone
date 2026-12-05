import { SORT_CHOICES, type OrdersSort } from "./ordersView";

// Le sens du tri des listes de commandes (06/12) : deux boutons toujours visibles, le choisi en pastille bleue,
// comme les onglets (`.admin-seg`). Sur téléphone ils se partagent la largeur et le « Plus » disparaît ; sur les
// plus étroits (320 px) le texte passe à la ligne au lieu de déborder.
export default function OrdersSortChoice({ sort, onChange }: { sort: OrdersSort; onChange: (sort: OrdersSort) => void }) {
  return (
    <div role="group" aria-label="Trier par date" className="admin-seg w-full sm:w-auto">
      {SORT_CHOICES.map((choice) => (
        <button
          key={choice.value}
          type="button"
          className="min-w-0 flex-1 justify-center whitespace-normal px-2 text-center sm:whitespace-nowrap sm:px-3.5"
          aria-pressed={sort === choice.value}
          onClick={() => onChange(choice.value)}
        >
          <span>
            <span className="hidden sm:inline">Plus </span>
            <span className="capitalize sm:normal-case">{choice.label}</span> d&apos;abord
          </span>
        </button>
      ))}
    </div>
  );
}
