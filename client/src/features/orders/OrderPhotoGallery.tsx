"use client";

import { useRef, useState } from "react";
import type { OrderPhoto } from "@/types/api";

const source = (photo: OrderPhoto) => `data:${photo.mimeType};base64,${photo.data}`;

// Les photos de son appareil, vues par le client sur son suivi (17/12). Un toucher ouvre la photo en grand dans un
// <dialog> natif, qui gère le fond, la touche Échap et le focus.
export default function OrderPhotoGallery({ photos }: { photos: OrderPhoto[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [shown, setShown] = useState<OrderPhoto | null>(null);
  if (photos.length === 0) return null;

  return (
    <section aria-label="Photos de votre appareil" className="card neon-deco space-y-3 p-4">
      <h3 className="text-lg">Photos de votre appareil</h3>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {photos.map((photo, index) => (
          <li key={photo.id}>
            <button
              type="button"
              className="block w-full overflow-hidden rounded-lg border border-line"
              aria-label={`Voir la photo ${index + 1} en grand`}
              onClick={() => {
                setShown(photo);
                dialog.current?.showModal();
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- une image en base64 de la base */}
              <img src={source(photo)} alt={`Photo ${index + 1} de votre appareil`} className="aspect-square w-full object-cover" />
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialog}
        aria-label="Photo de votre appareil"
        onClose={() => setShown(null)}
        className="m-auto max-h-[92dvh] w-[min(40rem,calc(100vw-1rem))] overflow-y-auto rounded-xl border border-line bg-surface p-3 text-ink backdrop:bg-black/80"
      >
        <form method="dialog" className="mb-2 flex justify-end">
          <button type="submit" className="btn btn-secondary">
            Fermer
          </button>
        </form>
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element -- une image en base64 de la base
          <img src={source(shown)} alt="Votre appareil en grand" className="mx-auto max-h-[75dvh] w-auto rounded-lg" />
        ) : null}
      </dialog>
    </section>
  );
}
