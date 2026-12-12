"use client";

import { useState } from "react";
import { useRepairsQuery } from "@/features/admin/api/repairsApi";
import EditDialog from "@/features/admin/products/EditDialog";
import { errorMessage } from "@/lib/errors";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import { parseRepairSearch } from "./repairsView";
import RepairsTable from "./RepairsTable";

// « Liste des réparations » (12/12), comme « Liste des ventes » du Comptoir : les fiches rendues aujourd'hui (jour d'Alger).
// Elles ont quitté les onglets, mais le client peut revenir chercher son ticket : un clic ouvre la fiche et ses tickets.
// Sans réseau, la liste du serveur n'est pas disponible (même règle que la liste du Comptoir).
export default function RepairsTodayDialog({
  open,
  onClose,
  showMoney,
  onOpenRepair,
}: {
  open: boolean;
  onClose: () => void;
  showMoney: boolean;
  onOpenRepair: (id: number) => void;
}) {
  const [text, setText] = useState("");
  const search = useDebouncedValue(parseRepairSearch(text));
  const { data, error, isFetching } = useRepairsQuery({ stage: "today", q: search }, { skip: !open, pollingInterval: open ? 60_000 : 0 });

  return (
    <EditDialog open={open} title="Liste des réparations" size="md" onClose={onClose}>
      <div className="space-y-3">
        <label className="block">
          <span className="sr-only">Chercher dans les réparations rendues aujourd&apos;hui</span>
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
        <p className="text-sm font-semibold">Rendues aujourd&apos;hui{data ? ` (${data.length})` : ""}</p>
        {error ? (
          <p role="alert" className="field-error">
            {errorMessage(error, "La liste du serveur demande du réseau.")}
          </p>
        ) : (
          <RepairsTable
            repairs={data}
            busy={isFetching}
            showMoney={showMoney}
            empty={search ? "Aucune réparation rendue aujourd'hui ne correspond." : "Aucune réparation rendue aujourd'hui."}
            onOpen={onOpenRepair}
          />
        )}
      </div>
    </EditDialog>
  );
}
