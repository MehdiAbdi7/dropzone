"use client";

import { useState } from "react";
import { useCashTodayQuery } from "@/features/admin/api/cashApi";
import { useRepairsQuery } from "@/features/admin/api/repairsApi";
import EditDialog from "@/features/admin/products/EditDialog";
import { errorMessage } from "@/lib/errors";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import { parseRepairSearch } from "./repairsView";
import RepairsTable from "./RepairsTable";

// « Liste des réparations » (12/12), comme « Liste des ventes » du Comptoir : les fiches rendues depuis l'ouverture de la caisse
// du jour (une fiche ne se rend que caisse ouverte : c'est donc le jour de caisse, jour d'Alger). Elles ont quitté les onglets, mais le client peut revenir chercher son ticket : un clic ouvre la fiche et ses tickets.
// Sans caisse ouverte ni réseau, la liste du serveur n'est pas disponible (même règle que la liste du Comptoir).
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
  const { data: cash } = useCashTodayQuery();
  const opened = Boolean(cash?.day?.openedAt);
  const { data, error, isFetching } = useRepairsQuery({ stage: "today", q: search }, { skip: !open || !opened, pollingInterval: open ? 60_000 : 0 });

  return (
    <EditDialog open={open} title="Réparations rendues aujourd'hui" size="md" onClose={onClose}>
      <div className="space-y-3">
        <label className="block">
          <span className="sr-only">Chercher dans les réparations rendues depuis l&apos;ouverture de la caisse</span>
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
        <p className="text-sm font-semibold">Rendues depuis l&apos;ouverture de la caisse{data ? ` (${data.length})` : ""}</p>
        {!opened ? (
          <p className="text-sm text-ink-muted">La liste du serveur demande du réseau et une caisse ouverte.</p>
        ) : error ? (
          <p role="alert" className="field-error">
            {errorMessage(error, "La liste du serveur demande du réseau.")}
          </p>
        ) : (
          <RepairsTable
            repairs={data}
            busy={isFetching}
            showMoney={showMoney}
            empty={{ title: "Rien de rendu pour l'instant", text: "Une réparation rendue à son client s'affichera ici jusqu'à la fermeture." }}
            searching={search !== ""}
            onOpen={onOpenRepair}
          />
        )}
      </div>
    </EditDialog>
  );
}
