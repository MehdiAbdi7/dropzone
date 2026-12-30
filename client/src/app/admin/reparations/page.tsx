"use client";

import { Suspense, useState, useSyncExternalStore } from "react";
import { useAdminRole } from "@/features/admin/AdminRoleContext";
import PendingList from "@/features/admin/PendingList";
import { useRepairCountsQuery, useRepairsQuery } from "@/features/admin/api/repairsApi";
import { ListIcon, PlusIcon } from "@/components/ui/icons";
import RepairCreateForm from "@/features/admin/repairs/RepairCreateForm";
import RepairsListDialog from "@/features/admin/repairs/RepairsListDialog";
import RepairWindow from "@/features/admin/repairs/RepairWindow";
import RepairCard from "@/features/admin/repairs/RepairCard";
import { parseRepairSearch, repairCapabilities, repairColumns } from "@/features/admin/repairs/repairsView";
import { useRepairWindow } from "@/features/admin/repairs/useRepairWindow";
import OrdersToolbar, { NO_FILTER } from "@/features/admin/orders/OrdersToolbar";
import { HeadButton, PageActions } from "@/features/admin/PageSlots";
import StepBoard from "@/features/admin/ui/StepBoard";
import { errorMessage, isNetworkError } from "@/lib/errors";
import { useDebouncedValue } from "@/lib/useDebouncedValue";

// Les réparations de l'atelier (18/11, étape 2) : les appareils confiés au magasin, de « Reçu » à « Rendu ».
// Une colonne par étape depuis le 30/12, comme les commandes ; un clic sur une fiche ouvre sa fenêtre, sur l'étape où en est
// l'appareil. Les fiches rendues sont dans l'Historique.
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
  const [filter, setFilter] = useState(NO_FILTER);
  const [creating, setCreating] = useState(false);
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const caps = repairCapabilities(useAdminRole());
  const repairWindow = useRepairWindow();
  // La recherche attend une pause dans la saisie : chaque touche relancerait la requête.
  const search = useDebouncedValue(parseRepairSearch(filter.q));
  // Deux demandes et non une : ce sont les deux listes gardées pour le hors ligne (lib/offline/catalog.ts).
  const fresh = useRepairsQuery({ stage: "new", q: search }, { pollingInterval: 30_000 });
  const ongoing = useRepairsQuery({ stage: "ongoing", q: search }, { pollingInterval: 30_000 });
  const { data: counts } = useRepairCountsQuery(undefined, { pollingInterval: 30_000 });
  const error = fresh.error ?? ongoing.error;
  const received = fresh.data && ongoing.data ? [...fresh.data, ...ongoing.data] : undefined;
  // Le serveur rend les plus récentes d'abord.
  const repairs = filter.sort === "oldest" ? received?.slice().reverse() : received;
  const [listOpen, setListOpen] = useState(false);

  return (
    <div className="space-y-4">
      <PageActions>
        <HeadButton icon={ListIcon} label="Liste des réparations" onClick={() => setListOpen(true)} />
        {caps.createsRepair ? <HeadButton primary icon={PlusIcon} label="Nouvelle réparation" short="Nouvelle" onClick={() => setCreating(true)} /> : null}
      </PageActions>

      <PendingList scope="repair" q={filter.q.trim()} />

      {online ? null : (
        <p role="status" className="card p-3 text-sm text-ink-muted">
          Hors ligne : voici les réparations gardées sur ce téléphone. Les étapes et les modifications attendent le réseau.
        </p>
      )}

      <OrdersToolbar filter={filter} onChange={setFilter} searchLabel="Chercher une réparation" />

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
        <StepBoard
          columns={repairs && repairColumns(repairs)}
          busy={fresh.isFetching || ongoing.isFetching}
          searching={search !== ""}
          hidden={search === "" && repairs && counts ? Math.max(0, counts.open - repairs.length) : 0}
          amount={caps.seesClientMoney ? (repair) => (repair.underWarranty ? 0 : repair.total) : undefined}
          card={(repair) => <RepairCard repair={repair} now={ongoing.fulfilledTimeStamp} showMoney={caps.seesClientMoney} onOpen={repairWindow.open} />}
        />
      )}

      <RepairsListDialog open={listOpen} onClose={() => setListOpen(false)} showMoney={caps.seesClientMoney} onOpenRepair={repairWindow.open} />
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
