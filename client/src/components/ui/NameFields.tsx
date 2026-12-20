"use client";

import { useState } from "react";
import { joinName, splitName } from "@/lib/personName";

// Prénom puis nom, deux champs pour le même « nom complet » (21/12). Le parent garde une seule chaîne `value`
// (« Prénom Nom ») : c'est ce que reçoit l'API. Les deux champs sont rendus l'un après l'autre (pas d'enveloppe) pour se
// ranger dans la grille du formulaire qui les accueille.
export default function NameFields({ value, onChange, firstLabel = "Prénom", lastLabel = "Nom" }: { value: string; onChange: (fullName: string) => void; firstLabel?: string; lastLabel?: string }) {
  const [parts, setParts] = useState(() => splitName(value));
  // Une valeur changée de l'extérieur (formulaire vidé, autre client chargé) remplace ce qui est affiché ; ce que les
  // champs ont eux-mêmes écrit ne les touche pas (sinon l'espace tapé après le prénom disparaîtrait).
  if (joinName(parts) !== joinName(splitName(value))) setParts(splitName(value));

  const change = (next: typeof parts) => {
    setParts(next);
    onChange(joinName(next));
  };

  return (
    // Côte à côte dès que la place le permet (9 rem au moins chacun) ; sur un très petit écran, l'un sous l'autre.
    <div className="col-span-full grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3">
      <label className="block text-sm font-semibold">
        <span className="label">{firstLabel}</span>
        <input className="input" autoComplete="off" maxLength={39} value={parts.firstName} onChange={(event) => change({ ...parts, firstName: event.target.value })} />
      </label>
      <label className="block text-sm font-semibold">
        <span className="label">{lastLabel}</span>
        <input className="input" autoComplete="off" maxLength={39} value={parts.lastName} onChange={(event) => change({ ...parts, lastName: event.target.value })} />
      </label>
    </div>
  );
}
