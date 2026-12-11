"use client";

import type { ReactNode } from "react";
import ProductImage from "@/components/ui/ProductImage";
import { GridIcon, PhoneIcon } from "@/components/ui/icons";

// Le même cadre des deux côtés (10/12, demande de Mehdi) : l'appareil donné et chaque appareil repris ont la même
// photo, les mêmes marges et la même disposition (image, nom, prix, boutons). L'image prend la place qui reste :
// quand les carrés se multiplient, elle rétrécit et le reste ne bouge pas.
export default function PhoneTile({
  label,
  image,
  name,
  subtitle,
  children,
  actions,
}: {
  label: string;
  image: string | null;
  name: string;
  subtitle?: ReactNode;
  // Le prix, et ce qui se change sur place (prix accordé, quantité).
  children?: ReactNode;
  actions: ReactNode;
}) {
  return (
    <article aria-label={label} className="flex min-h-0 min-w-0 flex-col items-center gap-1 rounded-lg border border-line bg-surface-2 p-2 text-center">
      {/* Hauteur fixe sur téléphone (la page défile) ; sur ordinateur, la photo prend la place qui reste. */}
      <div className="relative h-56 w-full shrink-0 lg:h-auto lg:min-h-0 lg:flex-1 max-lg:[.grid-cols-2_&]:h-40 [&_img]:!p-1">
        {image ? (
          <ProductImage offline src={image} alt="" sizes="(min-width: 1024px) 30vw, 80vw" />
        ) : (
          <PhoneIcon className="absolute inset-0 m-auto h-3/5 max-h-24 w-auto text-ink-muted/40" />
        )}
      </div>
      <p className="w-full shrink-0 truncate text-sm font-semibold">{name}</p>
      {subtitle ? <div className="flex w-full shrink-0 flex-wrap items-center justify-center gap-1 text-xs text-ink-muted">{subtitle}</div> : null}
      <div className="flex shrink-0 flex-col items-center gap-1">{children}</div>
      {/* Des boutons de même largeur, sur un seul rang. */}
      <div className="grid w-full shrink-0 auto-cols-fr grid-flow-col gap-1">{actions}</div>
    </article>
  );
}

// Un bouton d'une case : son texte quand la case est grande, son icône seule quand elle est petite (le nom reste lu).
export function TileButton({
  label,
  icon,
  compact,
  status,
  onClick,
}: {
  label: string;
  icon: ReactNode;
  compact: boolean;
  // Une pastille : verte quand c'est rempli, rouge quand il reste à faire.
  status?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`btn btn-secondary btn-small min-w-0 gap-1.5 !px-1 !text-xs sm:!text-sm ${compact ? "!min-h-8" : ""}`}
      aria-label={status === undefined ? label : `${label} (${status ? "rempli" : "à remplir"})`}
      title={label}
      onClick={onClick}
    >
      {status === undefined ? null : <Dot done={status} />}
      {compact ? icon : label}
    </button>
  );
}

export const Dot = ({ done }: { done: boolean }) => (
  <span aria-hidden="true" className={`inline-block size-2.5 shrink-0 rounded-full ${done ? "bg-emerald-500" : "bg-red"}`} />
);

// La grille des cases : une grande, puis des carrés qui se partagent la place. Sur téléphone, deux par rang.
const THREE = "grid-cols-2 lg:grid-cols-3";
const COLUMNS = ["grid-cols-1", "grid-cols-1", "grid-cols-2", THREE, "grid-cols-2"];
export const tileGrid = (count: number) => `grid min-h-0 flex-1 auto-rows-fr gap-2 ${COLUMNS[count] ?? THREE}`;

// La case vide : toute la case se touche, avec un vrai bouton au milieu.
export function ChoosePhone({ onClick, label = "Choisir un produit", className = "" }: { onClick: () => void; label?: string; className?: string }) {
  return (
    <button
      type="button"
      className={`group flex min-h-52 cursor-pointer flex-col items-center justify-center gap-4 rounded-lg border border-dashed border-line bg-surface-2 p-4 lg:min-h-0 lg:flex-1 ${className}`}
      onClick={onClick}
    >
      <GridIcon className="h-16 w-16 text-blue-ink/70" />
      <span className="btn btn-primary pointer-events-none">{label}</span>
    </button>
  );
}
