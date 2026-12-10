import type { ReactNode } from "react";
import { CheckIcon } from "@/components/ui/icons";

// L'écran de fin d'un geste du comptoir : une seule carte au milieu (10/12, les deux cartes côte à côte faisaient
// désordre sur PC). Ce qui vient d'être enregistré, puis les papiers à remettre, puis la suite.
export default function DoneCard({
  title,
  newLabel,
  onNew,
  documents,
  links,
  children,
}: {
  title: string;
  newLabel: string;
  onNew: () => void;
  documents?: ReactNode;
  // Les liens secondaires (voir la commande…).
  links?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section role="status" className="card mx-auto w-full max-w-lg space-y-4 p-4 sm:p-5" aria-labelledby="done-title">
      <div className="space-y-2 text-center">
        <span aria-hidden="true" className="mx-auto grid size-10 place-items-center rounded-full bg-emerald-500/15 text-emerald-500">
          <CheckIcon />
        </span>
        <h2 id="done-title" className="text-xl sm:text-2xl">
          {title}
        </h2>
        {children}
      </div>
      {documents ? (
        <div className="space-y-2 border-t border-line pt-4">
          <h3 className="text-base">Documents à remettre</h3>
          {documents}
        </div>
      ) : null}
      <div className="grid gap-2 border-t border-line pt-4 sm:auto-cols-fr sm:grid-flow-col">
        {links}
        <button type="button" className="btn btn-primary w-full" onClick={onNew}>
          {newLabel}
        </button>
      </div>
    </section>
  );
}

// Ce que le calcul du ticket a signalé : un cadeau épuisé n'a PAS été offert.
export function Notices({ notices }: { notices: string[] }) {
  return notices.length > 0 ? (
    <ul role="alert" className="space-y-1 font-semibold text-red">
      {notices.map((notice) => (
        <li key={notice}>{notice}</li>
      ))}
    </ul>
  ) : null;
}
