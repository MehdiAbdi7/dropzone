"use client";

import { Suspense, useState, useSyncExternalStore } from "react";
import { useAdminRole } from "@/features/admin/AdminRoleContext";
import PendingList from "@/features/admin/PendingList";
import { useRepairCountsQuery, useRepairsQuery } from "@/features/admin/api/repairsApi";
import { ListIcon, PlusIcon } from "@/components/ui/icons";
import RepairCreateForm from "@/features/admin/repairs/RepairCreateForm";
import RepairsTodayDialog from "@/features/admin/repairs/RepairsTodayDialog";
import RepairWindow from "@/features/admin/repairs/RepairWindow";
import RepairsTable from "@/features/admin/repairs/RepairsTable";
import RepairsTabs, { type RepairsTab } from "@/features/admin/repairs/RepairsTabs";
import { parseRepairSearch, repairCapabilities } from "@/features/admin/repairs/repairsView";
import { useRepairWindow } from "@/features/admin/repairs/useRepairWindow";
import { HeadButton, PageActions, PageTools } from "@/features/admin/PageSlots";
import SearchField from "@/features/admin/ui/SearchField";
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
      <PageActions>
        {followsCash ? <HeadButton icon={ListIcon} label="Rendues aujourd'hui" onClick={() => setListOpen(true)} /> : null}
        {caps.createsRepair ? <HeadButton primary icon={PlusIcon} label="Nouvelle réparation" short="Nouvelle" onClick={() => setCreating(true)} /> : null}
      </PageActions>

      <PendingList scope="repair" q={text.trim()} />

      {online ? null : (
        <p role="status" className="card p-3 text-sm text-ink-muted">
          Hors ligne : voici les réparations gardées sur ce téléphone. Les étapes et les modifications attendent le réseau.
        </p>
      )}

      <PageTools>
        <RepairsTabs tab={tab} onChange={setTab} newCount={counts?.new} ongoingCount={counts?.ongoing} />
        <SearchField label="Chercher une réparation" placeholder="Numéro, nom ou téléphone…" value={text} onChange={setText} />
      </PageTools>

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
          searching={search !== ""}
          empty={
            tab === "new"
              ? { title: "Rien à diagnostiquer", text: "Un appareil déposé par un client s'affichera ici." }
              : { title: "Aucune réparation en cours", text: "Un appareil diagnostiqué se suit ici, jusqu'à ce qu'il soit rendu." }
          }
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
