import { isStartOrder, type Order, orderOf, ORDERS } from "./results";
import SegmentedFilter from "./SegmentedFilter";

// Le tri, le même pour toutes les listes. Pas encore touché, il montre l'ordre de départ. Avec un seul résultat, il ne reste que pour
// enlever celui qu'on a choisi.
export default function OrderFilter({ order, found, onChange }: { order: Order | null; found: number; onChange: (order: Order | null) => void }) {
  if (isStartOrder(order) && found < 2) return null;
  return (
    <SegmentedFilter
      label="Tri"
      name="Trier les résultats"
      value={orderOf(order).value}
      options={ORDERS}
      onChange={onChange}
      onRemove={isStartOrder(order) ? undefined : () => onChange(null)}
    />
  );
}
