import type { ReactNode } from "react";
import { ArrowRightIcon } from "@/components/ui/icons";
import Dot from "./ui/Dot";

// Une case à remplir, qui ouvre sa fenêtre : pastille verte quand c'est rempli, rouge quand il reste à faire, grise quand
// c'est facultatif. La même au Comptoir et aux Réparations.
export default function Step({ label, done, optional = false, onClick, children }: { label: string; done: boolean; optional?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="step" onClick={onClick}>
      <Dot done={done} optional={optional} />
      <span className="min-w-0 flex-1">
        <span className="block font-display font-bold">
          {label}
          <span className="sr-only">{done ? " (rempli)" : optional ? " (facultatif)" : " (à remplir)"}</span>
        </span>
        <span className="block truncate text-sm text-ink-muted">{children}</span>
      </span>
      <ArrowRightIcon size={18} className="shrink-0 text-ink-muted" />
    </button>
  );
}
