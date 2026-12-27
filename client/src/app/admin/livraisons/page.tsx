"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { CashIcon, ListIcon, ReturnIcon } from "@/components/ui/icons";
import { useDeliverySummaryQuery, type DeliverySummary } from "@/features/admin/api/deliveriesApi";
import { useAdminOrdersQuery } from "@/features/admin/api/ordersApi";
import PendingList from "@/features/admin/PendingList";
import { deliveryColumns } from "@/features/admin/orders/boardColumns";
import OrderBoard from "@/features/admin/orders/OrderBoard";
import OrdersToolbar, { NO_FILTER } from "@/features/admin/orders/OrdersToolbar";
import OrderWindow from "@/features/admin/orders/OrderWindow";
import { useOrderWindow } from "@/features/admin/orders/useOrderWindow";
import { HeadButton, PageActions } from "@/features/admin/PageSlots";
import EditDialog from "@/features/admin/products/EditDialog";
import EmptyState from "@/features/admin/ui/EmptyState";
import StatTile from "@/features/admin/ui/StatTile";
import SessionLists from "@/features/admin/sales/SessionLists";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";

// Les livraisons, premier onglet de la section Commandes. En colonnes depuis le 23/12 : À confirmer, En préparation, Expédiée,
// Livrée. Une livraison se suit à part de la caisse : son argent n'est pas dans le tiroir, le livreur le reverse plus tard,
// et « Encaisser » l'écrit à la date du jour. Une livraison finie, annulée ou retournée se retrouve dans l'historique ; ce
// qu'elles ont rapporté, jour par jour, est derrière le bouton « Argent arrivé ».

const POLLING = { pollingInterval: 30_000 };

const dayLabel = (iso: string) => {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
};

export default function DeliveriesPage() {
  return (
    <Suspense>
      <Deliveries />
    </Suspense>
  );
}

function Deliveries() {
  const params = useSearchParams();
  const [filter, setFilter] = useState(NO_FILTER);
  const orderWindow = useOrderWindow();
  // Deux demandes et non une : les commandes à appeler gardent ainsi leurs 50 places, même avec beaucoup de colis en route.
  // Ce sont aussi les deux listes gardées pour le hors ligne (lib/offline/overlayOrders.ts).
  const query = { type: "delivery", q: filter.q.trim() || undefined, sort: filter.sort, page: 1, limit: 50 } as const;
  const fresh = useAdminOrdersQuery({ ...query, stage: "new" }, POLLING);
  const ongoing = useAdminOrdersQuery({ ...query, stage: "ongoing" }, POLLING);
  const error = fresh.error ?? ongoing.error;
  const orders = fresh.data && ongoing.data ? [...fresh.data.data, ...ongoing.data.data] : undefined;
  const total = (fresh.data?.pagination.total ?? 0) + (ongoing.data?.pagination.total ?? 0);
  const { data: summary } = useDeliverySummaryQuery();
  const [moneyOpen, setMoneyOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);

  return (
    <div className="space-y-4">
      <PageActions>
        <HeadButton icon={ListIcon} label="Liste des livraisons" onClick={() => setListOpen(true)} />
        {summary ? <HeadButton icon={CashIcon} label="Argent arrivé" onClick={() => setMoneyOpen(true)} /> : null}
      </PageActions>

      <PendingList scope="delivery" />
      <OrdersToolbar filter={filter} onChange={setFilter} searchLabel="Chercher une livraison" />
      {error ? (
        <p role="alert" className="field-error">
          {errorMessage(error)}
        </p>
      ) : (
        <OrderBoard
          columns={orders && deliveryColumns(orders)}
          first={params.get("status")}
          busy={fresh.isFetching || ongoing.isFetching}
          searching={filter.q.trim() !== ""}
          hidden={orders ? Math.max(0, total - orders.length) : 0}
          now={ongoing.fulfilledTimeStamp}
          onOpen={orderWindow.open}
        />
      )}

      <EditDialog open={moneyOpen} title="Argent arrivé" size="md" onClose={() => setMoneyOpen(false)}>
        {summary ? <MoneyIn summary={summary} /> : null}
      </EditDialog>
      <EditDialog open={listOpen} title="Liste des livraisons" size="md" onClose={() => setListOpen(false)}>
        <SessionLists scope="delivery" type="delivery" />
      </EditDialog>
      <OrderWindow id={orderWindow.id} onClose={orderWindow.close} />
    </div>
  );
}

function MoneyIn({ summary }: { summary: DeliverySummary }) {
  const { returned } = summary;
  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StatTile icon={CashIcon} tone="green" label="Déjà encaissé" value={formatPrice(summary.collectedTotal)} note="Hors caisse du magasin" />
        <StatTile
          icon={ReturnIcon}
          tone={returned.count > 0 ? "red" : "muted"}
          label="Colis retournés"
          value={String(returned.count)}
          note={returned.fees > 0 ? `Frais de retour payés : ${formatPrice(returned.fees)}` : "Refusés, stock remis"}
        />
      </div>
      {summary.collectedByDay.length === 0 ? (
        <EmptyState icon={CashIcon} title="Rien d'arrivé pour l'instant" text="L'argent d'une livraison s'ajoute ici quand vous touchez « Encaisser »." />
      ) : (
        <table className="admin-table">
          <thead>
            <tr>
              <th scope="col">Jour</th>
              <th scope="col" className="text-right">
                Encaissé
              </th>
            </tr>
          </thead>
          <tbody>
            {summary.collectedByDay.map((day) => (
              <tr key={day.date}>
                <th scope="row" className="font-semibold">
                  {dayLabel(day.date)}
                </th>
                <td className="text-right font-bold tabular-nums">{formatPrice(day.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
