"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ListIcon } from "@/components/ui/icons";
import { useAdminOrdersQuery } from "@/features/admin/api/ordersApi";
import PendingList from "@/features/admin/PendingList";
import { deliveryColumns } from "@/features/admin/orders/boardColumns";
import OrderCard from "@/features/admin/orders/OrderCard";
import OrdersToolbar, { NO_FILTER } from "@/features/admin/orders/OrdersToolbar";
import OrderWindow from "@/features/admin/orders/OrderWindow";
import { useOrderWindow } from "@/features/admin/orders/useOrderWindow";
import { HeadButton, PageActions } from "@/features/admin/PageSlots";
import EditDialog from "@/features/admin/products/EditDialog";
import SessionLists from "@/features/admin/sales/SessionLists";
import StepBoard from "@/features/admin/ui/StepBoard";
import { errorMessage } from "@/lib/errors";

// Les livraisons, premier onglet de la section Commandes. En colonnes depuis le 23/12 : À confirmer, En préparation, Expédiée,
// Livrée. Une livraison se suit à part de la caisse : son argent n'est pas dans le tiroir, le livreur le reverse plus tard,
// et « Encaisser » l'écrit à la date du jour. Une livraison finie, annulée ou retournée se retrouve dans l'historique.

const POLLING = { pollingInterval: 30_000 };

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
  const [listOpen, setListOpen] = useState(false);

  return (
    <div className="space-y-4">
      <PageActions>
        <HeadButton icon={ListIcon} label="Liste des livraisons" onClick={() => setListOpen(true)} />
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

      <EditDialog open={listOpen} title="Liste des livraisons" size="md" onClose={() => setListOpen(false)}>
        <SessionLists scope="delivery" type="delivery" />
      </EditDialog>
      <OrderWindow id={orderWindow.id} onClose={orderWindow.close} />
    </div>
  );
}
