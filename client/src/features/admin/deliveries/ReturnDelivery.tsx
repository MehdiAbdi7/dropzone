"use client";

import { useId, useState } from "react";
import { DialogFooter } from "@/components/ui/DialogFooter";
import { useReturnDeliveryMutation } from "@/features/admin/api/ordersApi";
import EditDialog from "@/features/admin/products/EditDialog";
import PaymentChoice from "@/features/admin/ui/PaymentChoice";
import { errorMessage } from "@/lib/errors";
import type { PaymentMethod } from "@/types/api";

// Un colis qui revient : le client l'a refusé ou n'a pas répondu à la société de livraison. Le produit
// revient en stock et se remet en vente tout seul. DropZone paie le retour : le montant dépend de la
// wilaya et de la société, donc on le saisit à chaque fois (0 si rien n'est facturé). Il se retranche
// de l'argent des livraisons et du bénéfice, dans l'historique, hors caisse du magasin.
export default function ReturnDelivery({ orderId, number }: { orderId: number; number: string }) {
  const [open, setOpen] = useState(false);
  const [fee, setFee] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [giveBack, { isLoading, error }] = useReturnDeliveryMutation();
  // Le bouton est dans le bas de la fenêtre, hors du formulaire : il le retrouve par cet id.
  const formId = useId();
  const amount = fee.trim() === "" ? Number.NaN : Number(fee);
  const valid = Number.isInteger(amount) && amount >= 0;

  return (
    <>
      <button type="button" className="btn btn-secondary" onClick={() => setOpen(true)}>
        Colis retourné
      </button>
      <EditDialog open={open} title="Colis retourné" sub={`Commande ${number}`} size="sm" closeLabel="Annuler" onClose={() => setOpen(false)}>
        <p className="text-sm text-ink-muted">Le client a refusé le colis ou n&apos;a pas répondu. Le produit revient en stock et se remet en vente.</p>
        <form
          id={formId}
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (valid) giveBack({ id: orderId, fee: amount, method });
          }}
        >
          <label className="block text-sm font-semibold">
            <span className="label">Ce que DropZone paie pour ce retour (DA)</span>
            <input className="input" inputMode="numeric" placeholder="0 si rien n'est facturé" value={fee} onChange={(event) => setFee(event.target.value.replace(/\D/g, ""))} />
          </label>
          <div>
            <p className="label">Payé par</p>
            <PaymentChoice label="Payé par" value={method} onChange={setMethod} />
          </div>
        </form>
        {error ? (
          <p role="alert" className="field-error">
            {errorMessage(error)}
          </p>
        ) : null}
        <DialogFooter>
          <button type="submit" form={formId} className="btn btn-primary" disabled={isLoading || !valid}>
            Confirmer le retour
          </button>
        </DialogFooter>
      </EditDialog>
    </>
  );
}
