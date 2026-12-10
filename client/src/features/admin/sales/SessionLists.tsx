"use client";

import { useState } from "react";
import PendingList from "@/features/admin/PendingList";
import type { PendingScope } from "@/lib/offline/pending";
import type { OrderType } from "@/types/api";
import OrdersSinceOpening from "./OrdersSinceOpening";

// Sous le formulaire (10/12) : ce qui attend le réseau puis ce qui est enregistré, pour CE canal seulement, avec une
// seule recherche pour les deux (nom du client, numéro donné ou téléphone).
export default function SessionLists({ scope, type }: { scope: PendingScope; type: OrderType }) {
  const [text, setText] = useState("");

  return (
    <div className="space-y-3">
      <label className="block">
        <span className="sr-only">Chercher dans les listes</span>
        <input
          className="input"
          type="search"
          autoComplete="off"
          maxLength={60}
          placeholder="Chercher : nom du client ou numéro…"
          value={text}
          // Entrée ne doit rien valider.
          onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <PendingList scope={scope} q={text} />
      <OrdersSinceOpening type={type} q={text} />
    </div>
  );
}
