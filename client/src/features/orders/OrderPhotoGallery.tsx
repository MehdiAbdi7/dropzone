"use client";

import { useRef, useState } from "react";
import type { OrderPhoto } from "@/types/api";

const source = (photo: OrderPhoto) => `data:${photo.mimeType};base64,${photo.data}`;

// Les photos de son appareil, vues par le client sur son suivi (17/12) : une grande photo, les autres en miniatures dessous.
// La photo est montrée entière (`object-contain`), rien n'est rogné. Un toucher l'ouvre en grand dans un <dialog> natif,
// qui gère le fond, la touche Échap et le focus.
export default function OrderPhotoGallery({ photos }: { photos: OrderPhoto[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [chosen, setChosen] = useState(0);
  if (photos.length === 0) return null;
  const current = photos[chosen] ?? photos[0];

  return (
    <section aria-label="Photos de votre appareil" className="card neon-deco space-y-3 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-lg">Votre appareil</h3>
        <p className="shrink-0 text-sm text-ink-muted">
          {photos.indexOf(current) + 1} / {photos.length}
        </p>
      </div>
      <button
        type="button"
        className="block w-full overflow-hidden rounded-xl border border-line bg-black"
        aria-label="Voir la photo en grand"
        onClick={() => dialog.current?.showModal()}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- une image en base64 de la base */}
        <img src={source(current)} alt="Votre appareil" className="mx-auto aspect-[4/3] w-full object-contain" />
      </button>
      {photos.length > 1 ? (
        <ul className="flex justify-center gap-2">
          {photos.map((photo, index) => (
            <li key={photo.id} className="w-16">
              <button
                type="button"
                className={`block w-full overflow-hidden rounded-lg border-2 bg-black transition-opacity ${photo === current ? "border-blue" : "border-transparent opacity-60"}`}
                aria-label={`Photo ${index + 1}`}
                aria-pressed={photo === current}
                onClick={() => setChosen(index)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- une image en base64 de la base */}
                <img src={source(photo)} alt="" className="aspect-square w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <dialog
        ref={dialog}
        aria-label="Photo de votre appareil"
        className="m-auto max-h-[92dvh] w-[min(40rem,calc(100vw-1rem))] overflow-y-auto rounded-xl border border-line bg-surface p-3 text-ink backdrop:bg-black/80"
      >
        <form method="dialog" className="mb-2 flex justify-end">
          <button type="submit" className="btn btn-secondary">
            Fermer
          </button>
        </form>
        {/* eslint-disable-next-line @next/next/no-img-element -- une image en base64 de la base */}
        <img src={source(current)} alt="Votre appareil en grand" className="mx-auto max-h-[75dvh] w-auto rounded-lg" />
      </dialog>
    </section>
  );
}
