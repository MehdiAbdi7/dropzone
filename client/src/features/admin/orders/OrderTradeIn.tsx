import Link from "next/link";
import { formatPrice } from "@/lib/format";
import { tradeInName, tradeInState, type ReturnedDevice } from "@/lib/tradeIn";
import type { AdminOrder } from "@/features/admin/api/ordersApi";

export const returnedDevice = (tradeIn: AdminOrder["tradeIns"][number]): ReturnedDevice => ({
  modelName: `${tradeIn.deviceModel.brand} ${tradeIn.deviceModel.name}`,
  price: tradeIn.price,
  received: tradeIn.received ?? { color: tradeIn.color },
});

// Les téléphones que le client a rendus dans un échange (lot 5, plusieurs depuis le 30/11), chacun avec son prix de reprise
// et où il en est (en vente ou non).
export default function OrderTradeIn({ tradeIns }: { tradeIns: AdminOrder["tradeIns"] }) {
  return (
    <section aria-labelledby="trade-in-title" className="card space-y-3 p-4">
      <h3 id="trade-in-title" className="text-lg">
        {tradeIns.length > 1 ? "Produits repris" : "Produit repris"}
      </h3>
      <ul className="space-y-3">
        {tradeIns.map((tradeIn) => (
          <li key={tradeIn.id} className="space-y-1">
            <p className="font-semibold">{tradeInName(returnedDevice(tradeIn))}</p>
            {tradeInState(tradeIn.received).map((text) => (
              <p key={text} className="text-sm">
                {text}
              </p>
            ))}
            <p className="text-sm font-semibold">Prix donné au client : {formatPrice(tradeIn.price)}</p>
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
