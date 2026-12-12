"use client";

import { useState } from "react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { useOrderReceiptQuery, useRefuseReceiptMutation, type AdminOrder } from "@/features/admin/api/ordersApi";
import EditDialog from "@/features/admin/products/EditDialog";

// Le reçu BaridiMob envoyé par le client (12/12), sur la réservation illimitée qui attend son avance. On l'ouvre, on le
// compare à son propre BaridiMob (montant, date, numéro du reçu) puis on confirme « Avance reçue » ; s'il est illisible ou
// faux, « Refuser le reçu » avec un motif que le client lit sur son suivi. Une photo peut être truquée : elle ne prouve rien.
export default function ReceiptViewer({ order }: { order: AdminOrder }) {
  const receipt = order.receipt;
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [refuse, refuseState] = useRefuseReceiptMutation();
  // La photo n'est lue qu'à l'ouverture de la fenêtre.
  const { data: photo, isFetching, error } = useOrderReceiptQuery(order.id, { skip: !open });

  if (!receipt) {
    return <p className="text-sm text-ink-muted">Le client n&apos;a pas encore envoyé de reçu.</p>;
  }
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold">
        {receipt.refusedAt ? `Reçu refusé (${receipt.refusalReason}), en attente d'un autre` : `Reçu envoyé le ${formatDate(receipt.uploadedAt)}`}
      </p>
      <button type="button" className="btn btn-secondary btn-small" onClick={() => setOpen(true)}>
        Voir le reçu
      </button>
      <EditDialog open={open} title={`Reçu de la commande ${order.reference}`} size="md" onClose={() => setOpen(false)}>
        <div className="space-y-3">
          {error ? (
            <p role="alert" className="field-error">
              {errorMessage(error)}
            </p>
          ) : photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- une image en base64 de la base, pas un fichier du site
            <img src={`data:${photo.mimeType};base64,${photo.data}`} alt={`Reçu BaridiMob envoyé par ${order.fullName}`} className="mx-auto max-h-[60vh] w-auto rounded-lg border border-line" />
          ) : (
            <p className="text-sm text-ink-muted">{isFetching ? "Chargement…" : "Aucune photo."}</p>
          )}
          {!receipt.refusedAt ? (
            <div className="flex flex-wrap items-end gap-2">
              <label className="min-w-48 flex-1">
                <span className="sr-only">Motif du refus</span>
                <input className="input" maxLength={200} placeholder="Motif du refus (photo floue, mauvais montant…)" value={reason} onChange={(event) => setReason(event.target.value)} />
              </label>
              <ConfirmDialog
                trigger="Refuser le reçu"
                title="Refuser ce reçu ?"
                confirmLabel="Oui, refuser"
                // L'erreur (motif vide…) s'affiche sous la photo.
                onConfirm={() =>
                  refuse({ id: order.id, reason })
                    .unwrap()
                    .then(() => {
                      setReason("");
                      setOpen(false);
                    }, () => {})
                }
              >
                Le client verra « {reason.trim() || "…"} » sur son suivi et pourra envoyer un autre reçu.
              </ConfirmDialog>
            </div>
          ) : null}
          {refuseState.error ? (
            <p role="alert" className="field-error">
              {errorMessage(refuseState.error)}
            </p>
          ) : null}
        </div>
      </EditDialog>
    </div>
  );
}
