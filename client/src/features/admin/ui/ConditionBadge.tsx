import type { ReactNode } from "react";
import { CONDITION_LABELS } from "@/config/catalog";
import type { Condition } from "@/types/api";

// L'état d'un appareil, le même partout dans le back-office (24/12, demande de Mehdi) : puce bleue pour « Neuf scellé »,
// rouge pour « Occasion ». Le mot reste écrit : la couleur seule ne suffit pas (daltonisme, impression).
export default function ConditionBadge({ condition, children, className = "" }: { condition: Condition; children?: ReactNode; className?: string }) {
  return (
    <span className={`condition ${className}`} data-condition={condition}>
      <ConditionDot condition={condition} />
      {children ?? CONDITION_LABELS[condition]}
    </span>
  );
}

// La puce seule, là où le mot est déjà écrit à côté : un choix, un titre.
export function ConditionDot({ condition }: { condition: Condition }) {
  return <span aria-hidden="true" className="condition-dot" data-condition={condition} />;
}
