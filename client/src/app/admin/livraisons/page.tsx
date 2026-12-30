"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { CashIcon, ListIcon, ReturnIcon } from "@/components/ui/icons";
import { useDeliverySummaryQuery, type DeliverySummary } from "@/features/admin/api/deliveriesApi";
import { useAdminOrdersQuery } from "@/features/admin/api/ordersApi";
import PendingList from "@/features/admin/PendingList";
import { deliveryColumns } from "@/features/admin/orders/boardColumns";
import OrderCard from "@/features/admin/orders/OrderCard";
import OrdersToolbar, { NO_FILTER } from "@/features/admin/orders/OrdersToolbar";
import OrderWindow from "@/features/admin/orders/OrderWindow";
import { useOrderWindow } from "@/features/admin/orders/useOrderWindow";
import { HeadButton, PageActions } from "@/features/admin/PageSlots";
import EditDialog from "@/features/admin/products/EditDialog";
import EmptyState from "@/features/admin/ui/EmptyState";
import StatTile from "@/features/admin/ui/StatTile";
import SessionLists from "@/features/admin/sales/SessionLists";
import StepBoard from "@/features/admin/ui/StepBoard";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";

// Les livraisons, premier onglet de la section Commandes. En colonnes depuis le 23/12 : À confirmer, En préparation, Expédiée,
// Livrée. Une livraison se suit à part de la caisse : son argent n'est pas dans le tiroir, le livreur le reverse plus tard,
// et « Encaisser » l'écrit à la date du jour. Une livraison finie, annulée ou retournée se retrouve dans l'historique ; ce
// qui reste à encaisser et ce qui est arrivé sont derrière le bouton « Argent des livraisons ».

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
        {summary ? <HeadButton icon={CashIcon} label="Argent des livraisons" onClick={() => setMoneyOpen(true)} /> : null}
      </PageActions>

      <PendingList scope="delivery" />
      <OrdersToolbar filter={filter} onChange={setFilter} searchLabel="Chercher une livraison" />
      {error ? (
        <p role="alert" className="field-error">
          {errorMessage(error)}
        </p>
      ) : (
        <StepBoard
          columns={orders && deliveryColumns(orders)}
          first={params.get("status")}
          busy={fresh.isFetching || ongoing.isFetching}
          searching={filter.q.trim() !== ""}
          hidden={orders ? Math.max(0, total - orders.length) : 0}
          amount={(order) => order.total}
          card={(order) => <OrderCard order={order} now={ongoing.fulfilledTimeStamp} onOpen={orderWindow.open} />}
        />
      )}

      <EditDialog open={moneyOpen} title="Argent des livraisons" size="md" onClose={() => setMoneyOpen(false)}>
        {summary ? <MoneyIn summary={summary} /> : null}
      </EditDialog>
      <EditDialog open={listOpen} title="Liste des livraisons" size="md" onClose={() => setListOpen(false)}>
        <SessionLists scope="delivery" type="delivery" />
      </EditDialog>
      <OrderWindow id={orderWindow.id} onClose={orderWindow.close} />
    </div>
  );
}

// L'argent dans l'ordre où il vit (28/12, demande de Mehdi) : les colis encore en route, ceux livrés dont l'argent est à
// récupérer, puis ce qui est arrivé. Plus aucun mot sur la caisse, retirée du back-office.
function MoneyIn({ summary }: { summary: DeliverySummary }) {
  const { inProgress, toCollect, returned } = summary;
  const parcels = (count: number) => `${count} colis`;
  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StatTile icon={CashIcon} tone={toCollect.count > 0 ? "amber" : "muted"} label="À encaisser" value={formatPrice(toCollect.total)} note={`${parcels(toCollect.count)} chez le client, argent pas encore reçu`} />
        <StatTile icon={CashIcon} tone="green" label="Déjà reçu" value={formatPrice(summary.collectedTotal)} note="Depuis le début" />
        <StatTile icon={ListIcon} tone="blue" label="En route" value={formatPrice(inProgress.total)} note={`${parcels(inProgress.count)} pas encore livré${inProgress.count > 1 ? "s" : ""}`} />
        <StatTile
          icon={ReturnIcon}
          tone={returned.count > 0 ? "red" : "muted"}
          label="Colis retournés"
          value={String(returned.count)}
          note={returned.fees > 0 ? `Frais de retour payés : ${formatPrice(returned.fees)}` : "Refusés, stock remis"}
        />
      </div>
      {summary.collectedByDay.length === 0 ? (
        <EmptyState icon={CashIcon} title="Rien reçu pour l'instant" text="L'argent d'une livraison s'ajoute ici quand vous touchez « Encaisser »." />
      ) : (
        <table className="admin-table">
          <caption className="pb-1.5 text-left text-sm font-semibold">Reçu jour par jour, sur 30 jours</caption>
          <thead>
            <tr>
              <th scope="col">Jour</th>
              <th scope="col" className="text-right">
                Reçu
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
