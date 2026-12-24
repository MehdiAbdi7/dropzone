import { isStartOrder, type Order, orderOf, ORDERS } from "./results";
import SegmentedFilter from "./SegmentedFilter";

// Le tri, le même pour toutes les listes. Pas encore touché, il montre l'ordre de départ. La vitrine n'a rien à ranger : il n'y est
// proposé que dans la fenêtre du téléphone. Avec un seul résultat, il ne reste que pour enlever celui qu'on a choisi.
export default function OrderFilter({ order, searching, found, inWindow, onChange }: { order: Order | null; searching: boolean; found: number; inWindow: boolean; onChange: (order: Order | null) => void }) {
  if (isStartOrder(order) && (searching ? found < 2 : !inWindow)) return null;
  return (
    <SegmentedFilter
      label="Tri"
      name="Trier les résultats"
      value={searching ? orderOf(order).value : null}
      options={ORDERS}
      onChange={onChange}
      onRemove={isStartOrder(order) ? undefined : () => onChange(null)}
    />
  );
}
