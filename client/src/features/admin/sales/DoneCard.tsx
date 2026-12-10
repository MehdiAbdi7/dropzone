import type { ReactNode } from "react";
import { CheckIcon } from "@/components/ui/icons";

// L'écran de fin d'un geste du comptoir (10/12, demande de Mehdi : « tout est trop mis ensemble ») : trois blocs
// séparés, toujours dans le même ordre. Ce qui vient d'être enregistré, puis les papiers à remettre, puis la suite.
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
    <section role="status" className="mx-auto grid w-full max-w-xl items-start gap-2 lg:max-w-4xl lg:grid-cols-2" aria-labelledby="done-title">
      <div className="card space-y-2 p-4 text-center">
        <span aria-hidden="true" className="mx-auto grid size-10 place-items-center rounded-full bg-emerald-500/15 text-emerald-500">
          <CheckIcon />
        </span>
        <h2 id="done-title" className="text-xl sm:text-2xl">
          {title}
        </h2>
        {children}
      </div>
      <div className="space-y-2">
      {documents ? (
        <div className="card space-y-2 p-3">
          <h3 className="text-base">Documents à remettre</h3>
          {documents}
        </div>
      ) : null}
      <div className="space-y-2">
        <button type="button" className="btn btn-primary w-full" onClick={onNew}>
          {newLabel}
        </button>
        {links ? <div className="grid auto-cols-fr gap-2 sm:grid-flow-col empty:hidden">{links}</div> : null}
      </div>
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
