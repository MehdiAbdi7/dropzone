"use client";

import { useState } from "react";
import { errorMessage } from "@/lib/errors";
import { shrinkReceipt } from "@/features/orders/receiptPhoto";
import { useAddOrderPhotoMutation, useOrderPhotosQuery, useRemoveOrderPhotoMutation, type AdminOrder } from "@/features/admin/api/ordersApi";
import { CloseIcon } from "@/components/ui/icons";
import EditDialog from "@/features/admin/products/EditDialog";

const MAX_PHOTOS = 4;

// Les photos de l'appareil montrées au client sur son suivi (17/12), tant qu'il n'a pas confirmé. Elles s'effacent toutes
// seules dès que la commande change d'étape (la base s'en charge).
export default function OrderPhotos({ order }: { order: AdminOrder }) {
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [add] = useAddOrderPhotoMutation();
  const [remove, removeState] = useRemoveOrderPhotoMutation();
  const { data: photos = [] } = useOrderPhotosQuery(order.id, { skip: !open });

  const waiting = (order.type === "delivery" && order.status === "pending") || (order.type === "pickup" && order.status === "reserved" && !order.advancePaidAt);
  if (!waiting) return null;

  const count = order.photos?.length ?? 0;
  const free = MAX_PHOTOS - count;

  // Une par une : chaque photo est réduite dans le navigateur avant de partir.
  async function send(files: File[]) {
    setSending(true);
    setProblem(null);
    try {
      for (const file of files.slice(0, free)) {
        await add({ id: order.id, photo: await shrinkReceipt(file) }).unwrap();
      }
      if (files.length > free) setProblem(`${MAX_PHOTOS} photos au maximum : les autres n'ont pas été envoyées.`);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : errorMessage(error));
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <button type="button" className="btn btn-secondary btn-small" onClick={() => setOpen(true)}>
        {count > 0 ? `Photos pour le client (${count})` : "Ajouter des photos"}
      </button>
      <EditDialog open={open} title="Photos pour le client" size="sm" closeLabel="Fermer" onClose={() => setOpen(false)}>
        <div className="space-y-3">
          <p className="text-sm text-ink-muted">
            Le client les voit sur sa page de suivi. Elles s&apos;effacent dès que la commande {order.type === "pickup" ? "est validée (avance reçue)" : "est confirmée"}.
          </p>
          {photos.length > 0 ? (
            <ul className="grid grid-cols-2 gap-2">
              {photos.map((photo, index) => (
                <li key={photo.id} className="relative overflow-hidden rounded-lg border border-line bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element -- une image en base64 de la base */}
                  <img src={`data:${photo.mimeType};base64,${photo.data}`} alt={`Photo ${index + 1}`} className="aspect-square w-full object-contain" />
                  <button
                    type="button"
                    className="absolute right-1 top-1 grid size-9 place-items-center rounded-full bg-black/70 text-white"
                    aria-label={`Retirer la photo ${index + 1}`}
                    disabled={removeState.isLoading}
                    onClick={() => void remove({ id: order.id, photoId: photo.id })}
                  >
                    <CloseIcon />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {free > 0 ? (
            <label className="btn btn-primary w-full cursor-pointer focus-within:outline-2">
              {sending ? "Envoi…" : `Choisir des photos (${free} au plus)`}
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                disabled={sending}
                onChange={(event) => {
                  const files = [...(event.target.files ?? [])];
                  // Vidé tout de suite : choisir la même photo une deuxième fois doit repartir.
                  event.target.value = "";
                  if (files.length > 0) void send(files);
                }}
              />
            </label>
          ) : null}
          {problem || removeState.error ? (
            <p role="alert" className="field-error">
              {problem ?? errorMessage(removeState.error)}
            </p>
          ) : null}
        </div>
      </EditDialog>
    </>
  );
}
