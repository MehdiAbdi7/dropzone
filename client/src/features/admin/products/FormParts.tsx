import type { ReactNode } from "react";

// Les petits éléments d'affichage du formulaire produit, sans état ni logique.

export function SectionHeading({ number, title, description }: { number: string; title: string; description: string }) {
  return (
    <div className="flex items-start gap-3 border-b border-line pb-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-blue-soft text-xs font-bold text-blue-ink">
        {number}
      </span>
      <div>
        <h3 className="font-display font-bold">{title}</h3>
        <p className="mt-0.5 text-sm text-ink-muted">{description}</p>
      </div>
    </div>
  );
}

// Les lignes d'une fiche produit (05/12) : toutes visibles à l'arrivée, deux colonnes sur téléphone, trois sur ordinateur.
export function SheetList({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">{children}</div>;
}

// Une ligne de la fiche : elle dit ce qu'elle ouvre (`title`), résume son état (`status`) et ouvre sa fenêtre.
// `state` : « done » rempli (point bleu), « todo » à compléter (point orange), « optional » facultatif (point gris).
export function SheetTile({
  title,
  status,
  state,
  preview,
  onClick,
}: {
  title: ReactNode;
  status: string;
  state: "done" | "todo" | "optional";
  preview: ReactNode;
  onClick: () => void;
}) {
  const dot = state === "done" ? "bg-blue" : state === "todo" ? "bg-amber" : "bg-line";
  return (
    <button
      type="button"
      onClick={onClick}
      className="card flex min-h-14 w-full min-w-0 items-center gap-3 px-3 py-2 text-left transition-colors hover:border-blue-ink"
    >
      <span className="relative hidden size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-surface-2 text-blue-ink sm:grid">{preview}</span>
      <span className="min-w-0 flex-1">
        <span className="admin-title block font-display text-sm leading-tight font-bold">{title}</span>
        <span className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-muted">
          <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${dot}`} />
          <span className="line-clamp-2 min-w-0 break-words">{status}</span>
        </span>
      </span>
      <span aria-hidden="true" className="hidden text-ink-muted sm:inline">
        ›
      </span>
    </button>
  );
}
