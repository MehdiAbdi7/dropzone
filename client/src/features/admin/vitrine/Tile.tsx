"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { PencilIcon, PlusIcon } from "@/components/ui/icons";

// Une case de la Vitrine (20/12, demande de Mehdi : la Boutique recréée, avec « Modifier » sur chaque chose). La case
// mène à l'étape suivante (ou à la fiche) ; la pastille posée sur l'image la modifie. Deux boutons frères, jamais l'un
// dans l'autre : toucher la pastille ne fait pas avancer.
export function Tile({
  href,
  name,
  meta,
  image,
  edit,
}: {
  // Sans lien (un modèle jamais mis en stock), la case est en pointillés.
  href?: string;
  name: string;
  meta?: ReactNode;
  image: ReactNode;
  edit?: ReactNode;
}) {
  const body = (
    <>
      <span className="relative block aspect-[4/3] w-full overflow-hidden rounded-lg bg-surface-2">{image}</span>
      <span className="line-clamp-2 text-sm leading-snug font-semibold">{name}</span>
      {meta ? <span className="mt-auto text-xs text-ink-muted">{meta}</span> : null}
    </>
  );
  const box = "flex h-full flex-col gap-1.5 rounded-xl border p-2 text-center";
  return (
    <li className="relative">
      {href ? (
        <Link href={href} className={`${box} border-line bg-surface transition-colors hover:border-blue-ink`}>
          {body}
        </Link>
      ) : (
        <div className={`${box} border-dashed border-line text-ink-muted`}>{body}</div>
      )}
      {edit}
    </li>
  );
}

export function TileGrid({ children }: { children: ReactNode }) {
  return <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">{children}</ul>;
}

const BADGE =
  "absolute top-3 right-3 grid size-9 cursor-pointer place-items-center rounded-full border border-line bg-surface/90 text-ink shadow-sm backdrop-blur-sm transition-colors hover:border-blue-ink hover:bg-blue hover:text-white focus-within:ring-2 focus-within:ring-blue";

// La pastille qui remplace une image : elle ouvre le sélecteur de fichiers.
export function PhotoPencil({ label, empty, onPick }: { label: string; empty: boolean; onPick: (file: File) => void }) {
  return (
    <label className={BADGE} title={empty ? "Ajouter l'image" : "Changer l'image"}>
      {empty ? <PlusIcon size={16} /> : <PencilIcon size={16} />}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-label={`${empty ? "Ajouter" : "Changer"} l'image de ${label}`}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onPick(file);
          event.target.value = "";
        }}
      />
    </label>
  );
}

// La pastille qui ouvre une fenêtre de réglages (les photos sur le socle d'une catégorie ou d'un type).
export function WindowPencil({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className={BADGE} title="Modifier l'image" aria-label={`Modifier l'image de ${label}`} onClick={onClick}>
      <PencilIcon size={16} />
    </button>
  );
}

// Une image absente.
export function NoImage({ text = "Pas d'image" }: { text?: string }) {
  return <span className="grid h-full w-full place-items-center text-xs text-ink-muted">{text}</span>;
}
