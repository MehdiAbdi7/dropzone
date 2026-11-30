import Link from "next/link";
import { formatPrice } from "@/lib/format";
import type { AdminOrder } from "@/features/admin/api/ordersApi";

// Les téléphones que le client a rendus dans un échange (lot 5, plusieurs depuis le 30/11), chacun avec son prix de reprise
// et où il en est (en vente ou non).
export default function OrderTradeIn({ tradeIns }: { tradeIns: AdminOrder["tradeIns"] }) {
  return (
    <section aria-labelledby="trade-in-title" className="card space-y-3 p-4">
      <h3 id="trade-in-title" className="text-lg">
        {tradeIns.length > 1 ? "Téléphones repris" : "Téléphone repris"}
      </h3>
      <ul className="space-y-3">
        {tradeIns.map((tradeIn) => (
          <li key={tradeIn.id} className="space-y-1">
            <p className="font-semibold">
              {tradeIn.deviceModel.brand} {tradeIn.deviceModel.name} · {tradeIn.color}
            </p>
            <p className="text-sm">Repris à {formatPrice(tradeIn.price)}, saisi à la main par le magasin.</p>
            <p className="text-sm text-ink-muted">
              {tradeIn.listedAt ? (
                "Déjà en vente dans le catalogue."
              ) : (
                <>
                  Pas encore en vente :{" "}
                  <Link href="/admin/reprises" className="underline">
                    fixer son prix de revente
                  </Link>
                  .
                </>
              )}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
