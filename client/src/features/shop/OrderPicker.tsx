import { SwapIcon } from "@/components/ui/icons";
import FilterPicker from "./FilterPicker";
import { type Order, orderOf, ORDERS, type Orders } from "./results";

// Dans la case, « Prix décroissant » n'y tient pas.
const SHORT: Partial<Record<Order, string>> = { "price-desc": "Prix ↓", price: "Prix ↑" };

// Le tri des cases, sur téléphone et tablette debout : une liste, ses quatre ou cinq noms ne tiennent pas côte à côte.
export default function OrderPicker({ order, orders = ORDERS, onChange }: { order: Order | null; orders?: Orders; onChange: (order: Order) => void }) {
  return (
    <FilterPicker
      label="Tri"
      emptyText="Tri"
      icon={<SwapIcon size={18} className="shrink-0 rotate-90" />}
      options={orders.map(({ value, label }) => ({ value, label, short: SHORT[value], detail: "", logoUrl: null }))}
      value={orderOf(order, orders).value}
      onChange={(next) => onChange(next as Order)}
    />
  );
}
