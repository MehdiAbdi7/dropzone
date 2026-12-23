"use client";

import type { ReactNode } from "react";
import StandPhoto from "@/components/ui/StandPhoto";
import { GridIcon, PhoneIcon, SearchIcon } from "@/components/ui/icons";

// Le même cadre des deux côtés (10/12, demande de Mehdi) : l'appareil donné et chaque appareil repris ont la même
// photo, les mêmes marges et la même disposition (image, nom, prix, boutons). La photo est posée sur le socle des
// catégories (13/12). Le bloc du nom et du prix a la même hauteur des deux côtés : la photo a donc la même taille.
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
      <div className="relative h-44 w-full shrink-0 lg:h-auto lg:min-h-0 lg:flex-1">
        <StandPhoto
          offline
          src={image}
          alt=""
          sizes="(min-width: 1024px) 30vw, 80vw"
          fallback={<PhoneIcon className="absolute inset-x-0 bottom-0 m-auto h-3/5 max-h-24 w-auto text-ink-muted/40" />}
        />
      </div>
      <div className="flex w-full shrink-0 flex-col items-center gap-1 lg:min-h-[8.5rem] short:min-h-28">
        <p className="w-full truncate text-sm font-semibold">{name}</p>
        {subtitle ? <div className="flex w-full flex-wrap items-center justify-center gap-1 text-xs text-ink-muted">{subtitle}</div> : null}
        <div className="flex flex-col items-center gap-1">{children}</div>
      </div>
      {/* Des boutons de même largeur, sur un seul rang. */}
      <div className="grid w-full shrink-0 auto-cols-fr grid-flow-col gap-1 lg:min-h-10 short:min-h-8 short:[&_button]:!min-h-8">{actions}</div>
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

// Vert : rempli. Rouge : reste à faire. Gris : facultatif, rien n'attend.
export const Dot = ({ done, optional = false }: { done: boolean; optional?: boolean }) => (
  <span aria-hidden="true" className={`inline-block size-2.5 shrink-0 rounded-full ${done ? "bg-emerald-500" : optional ? "bg-ink-muted/40" : "bg-red"}`} />
);

// La grille des cases : une grande, puis des carrés qui se partagent la place. Sur téléphone, deux par rang.
const THREE = "grid-cols-2 lg:grid-cols-3";
const COLUMNS = ["grid-cols-1", "grid-cols-1", "grid-cols-2", THREE, "grid-cols-2"];
export const tileGrid = (count: number) => `grid min-h-0 flex-1 auto-rows-fr gap-2 ${COLUMNS[count] ?? THREE}`;

// La case vide : toute la case se touche, avec un vrai bouton au milieu. Au Comptoir, `onSearch` ajoute le champ
// « Scanner ou chercher » : rien ne disait que la douchette marche déjà.
export function ChoosePhone({
  onClick,
  onSearch,
  label = "Choisir un produit",
  className = "",
}: {
  onClick: () => void;
  onSearch?: () => void;
  label?: string;
  className?: string;
}) {
  if (onSearch) {
    return (
      <div className={`flex min-h-52 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-line bg-surface-2 p-4 text-center lg:min-h-0 lg:flex-1 ${className}`}>
        {/* L'allure d'un champ, mais un bouton : un vrai champ prendrait les frappes de la douchette. */}
        <button type="button" className="input flex max-w-sm cursor-text items-center gap-2 text-left text-ink-muted" onClick={onSearch}>
          <SearchIcon className="size-5 shrink-0" />
          Scanner ou chercher un article
        </button>
        <p className="text-sm text-ink-muted">La douchette ajoute l&apos;article toute seule.</p>
        <button type="button" className="btn btn-primary" onClick={onClick}>
          {label}
        </button>
      </div>
    );
  }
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
