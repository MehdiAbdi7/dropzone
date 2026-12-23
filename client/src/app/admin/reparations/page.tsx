"use client";

import { Suspense, useState, useSyncExternalStore } from "react";
import { useAdminRole } from "@/features/admin/AdminRoleContext";
import PendingList from "@/features/admin/PendingList";
import { useRepairCountsQuery, useRepairsQuery } from "@/features/admin/api/repairsApi";
import { ListIcon, SearchIcon } from "@/components/ui/icons";
import RepairCreateForm from "@/features/admin/repairs/RepairCreateForm";
import RepairsTodayDialog from "@/features/admin/repairs/RepairsTodayDialog";
import RepairWindow from "@/features/admin/repairs/RepairWindow";
import RepairsTable from "@/features/admin/repairs/RepairsTable";
import RepairsTabs, { type RepairsTab } from "@/features/admin/repairs/RepairsTabs";
import { parseRepairSearch, repairCapabilities } from "@/features/admin/repairs/repairsView";
import { useRepairWindow } from "@/features/admin/repairs/useRepairWindow";
import { errorMessage, isNetworkError } from "@/lib/errors";
import { useDebouncedValue } from "@/lib/useDebouncedValue";

// Les réparations de l'atelier (18/11, étape 2) : les appareils confiés au magasin, de « Reçu » à « Rendu ».
// Depuis le 21/11, deux onglets comme les commandes (Nouvelles, En cours) à la place d'une pastille par étape ; un
// clic sur une fiche ouvre sa fenêtre, qui s'ouvre sur l'étape où en est l'appareil. Les fiches rendues sont dans
// l'Historique.
export default function RepairsPage() {
  return (
    <Suspense>
      <RepairsList />
    </Suspense>
  );
}

function subscribeOnline(change: () => void) {
  window.addEventListener("online", change);
  window.addEventListener("offline", change);
  return () => {
    window.removeEventListener("online", change);
    window.removeEventListener("offline", change);
  };
}

function RepairsList() {
  const [tab, setTab] = useState<RepairsTab>("new");
  const [text, setText] = useState("");
  const [creating, setCreating] = useState(false);
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const role = useAdminRole();
  const caps = repairCapabilities(role);
  // La liste des rendues suit la caisse du jour, que le technicien n'a pas (16/12).
  const followsCash = role !== "technician";
  const repairWindow = useRepairWindow();
  // La recherche attend une pause dans la saisie : chaque touche relancerait la requête.
  const search = useDebouncedValue(parseRepairSearch(text));
  const { data, error, isFetching } = useRepairsQuery({ stage: tab, q: search }, { pollingInterval: 30_000 });
  const { data: counts } = useRepairCountsQuery(undefined, { pollingInterval: 30_000 });
  const [listOpen, setListOpen] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-3">
        <h1 className="tabbed-title mr-auto text-2xl sm:text-3xl">Réparations</h1>
        <div className="flex items-center gap-2">
          {followsCash ? (
            <button type="button" className="btn btn-secondary gap-2" onClick={() => setListOpen(true)}>
              <ListIcon />
              Liste des réparations
            </button>
          ) : null}
          {caps.createsRepair ? (
            <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
              Nouvelle réparation
            </button>
          ) : null}
        </div>
      </div>

      <PendingList scope="repair" q={text.trim()} />

      {online ? null : (
        <p role="status" className="card p-3 text-sm text-ink-muted">
          Hors ligne : voici les réparations gardées sur ce téléphone. Les étapes et les modifications attendent le réseau.
        </p>
      )}

      {/* Comme la barre des commandes : une carte, les deux onglets à gauche et la recherche à droite. */}
      <div className="card flex flex-col gap-3 p-3 sm:flex-row sm:flex-wrap sm:items-center">
        <RepairsTabs tab={tab} onChange={setTab} newCount={counts?.new} ongoingCount={counts?.ongoing} />
        <label className="admin-search w-full sm:ml-auto sm:w-auto sm:min-w-48 sm:max-w-xs sm:flex-1">
          <span className="sr-only">Chercher une réparation</span>
          <SearchIcon size={18} />
          <input
            className="input"
            type="search"
            autoComplete="off"
            maxLength={60}
            placeholder="Numéro (061226-01), nom ou téléphone…"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
      </div>

      {isNetworkError(error) ? (
        // Sans réseau et sans copie sur ce téléphone (jamais ouvert en ligne) : on le dit, et on rappelle ce qui reste possible.
        <p role="status" className="card p-4 text-sm">
          Hors ligne : la liste des réparations n&apos;a pas encore été gardée sur ce téléphone (ouvrez cette page une fois avec du réseau). Vous pouvez quand même créer une nouvelle réparation avec le bouton ci-dessus : elle est gardée sur ce téléphone et part toute seule dès que le réseau revient.
        </p>
      ) : error ? (
        <p role="alert" className="field-error">
          {errorMessage(error)}
        </p>
      ) : (
        <RepairsTable
          repairs={data}
          busy={isFetching}
          showMoney={caps.seesClientMoney}
          empty={search ? "Aucune réparation ne correspond à cette recherche." : tab === "new" ? "Aucun appareil à regarder pour l'instant." : "Aucune réparation en cours."}
          onOpen={repairWindow.open}
        />
      )}

      {followsCash ? (
        <RepairsTodayDialog open={listOpen} onClose={() => setListOpen(false)} showMoney={caps.seesClientMoney} onOpenRepair={repairWindow.open} />
      ) : null}
      <RepairCreateForm
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(id) => {
          setCreating(false);
          repairWindow.open(id);
        }}
      />
      <RepairWindow id={repairWindow.id} onClose={repairWindow.close} />
    </div>
  );
}
