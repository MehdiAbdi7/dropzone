"use client";

import { useState } from "react";
import { DialogFooter } from "@/components/ui/DialogFooter";
import { useCollectDeliveryMutation } from "@/features/admin/api/ordersApi";
import PaymentChoice from "@/features/admin/ui/PaymentChoice";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import type { PaymentMethod } from "@/types/api";

// Encaisser une livraison livrée : l'argent est arrivé (le livreur ou la société de livraison l'a
// reversé). On choisit par quel moyen. L'argent compte le jour où l'on clique, et il n'entre
// jamais dans la caisse du magasin. CCP par défaut : c'est le cas le plus courant pour une société
// de livraison.
export default function CollectDelivery({ orderId, total }: { orderId: number; total: number }) {
  const [method, setMethod] = useState<PaymentMethod>("ccp");
  const [collect, { isLoading, error }] = useCollectDeliveryMutation();
  return (
    <div className="space-y-1">
      <h3 className="text-base">L&apos;argent est arrivé ?</h3>
      <p className="text-sm text-ink-muted">Il compte à la date d&apos;aujourd&apos;hui, avec les livraisons, jamais dans la caisse du magasin.</p>
      <DialogFooter>
        <PaymentChoice value={method} onChange={setMethod} />
        <button type="button" className="btn btn-primary" disabled={isLoading} onClick={() => collect({ id: orderId, method })}>
          Encaisser · {formatPrice(total)}
        </button>
        {error ? (
          <p role="alert" className="field-error w-full">
            {errorMessage(error)}
          </p>
        ) : null}
      </DialogFooter>
    </div>
  );
}
