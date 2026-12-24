import { isStartOrder, type Order, orderOf, ORDERS, type Orders } from "./results";
import SegmentedFilter from "./SegmentedFilter";

// Le tri, le même pour toutes les listes. Pas encore touché, il montre l'ordre de départ. Avec un seul résultat, il ne reste que pour
// enlever celui qu'on a choisi.
export default function OrderFilter({ order, found, onChange, orders = ORDERS }: { order: Order | null; found: number; onChange: (order: Order | null) => void; orders?: Orders }) {
  const start = isStartOrder(order, orders);
  if (start && found < 2) return null;
  return (
    <SegmentedFilter
      label="Tri"
      name="Trier les résultats"
      value={orderOf(order, orders).value}
      options={orders}
      onChange={onChange}
      onRemove={start ? undefined : () => onChange(null)}
    />
  );
}
