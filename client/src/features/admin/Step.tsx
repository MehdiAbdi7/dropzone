import type { ReactNode } from "react";
import { Dot } from "./counter/PhoneTile";

// Une case à remplir, qui ouvre sa fenêtre : pastille verte quand c'est rempli, rouge quand il reste à faire, grise quand
// c'est facultatif. La même au Comptoir et aux Réparations.
export default function Step({ label, done, optional = false, onClick, children }: { label: string; done: boolean; optional?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="block w-full min-w-0 rounded-lg border border-line bg-surface-2 p-3 text-left" onClick={onClick}>
      <span className="flex items-center gap-2 font-display font-bold">
        <Dot done={done} optional={optional} />
        {label}
        <span className="sr-only">{done ? " (rempli)" : optional ? " (facultatif)" : " (à remplir)"}</span>
      </span>
      <span className="mt-1 block truncate text-sm text-ink-muted">{children}</span>
    </button>
  );
}
