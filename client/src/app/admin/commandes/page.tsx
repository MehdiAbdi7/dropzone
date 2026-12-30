"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ListIcon } from "@/components/ui/icons";
import { useAcknowledged } from "@/features/admin/alerts/acknowledged";
import { useAdminOrdersQuery } from "@/features/admin/api/ordersApi";
import { ordersHref } from "@/features/admin/navConfig";
import PendingList from "@/features/admin/PendingList";
import { reservationColumns } from "@/features/admin/orders/boardColumns";
import OrderCard from "@/features/admin/orders/OrderCard";
import OrdersToolbar, { NO_FILTER } from "@/features/admin/orders/OrdersToolbar";
import OrderWindow from "@/features/admin/orders/OrderWindow";
import { HeadButton, PageActions } from "@/features/admin/PageSlots";
import EditDialog from "@/features/admin/products/EditDialog";
import { useOrderWindow } from "@/features/admin/orders/useOrderWindow";
import Loading from "@/features/admin/ui/Loading";
import SessionLists from "@/features/admin/sales/SessionLists";
import StepBoard from "@/features/admin/ui/StepBoard";
import { errorMessage } from "@/lib/errors";

// Les réservations, second onglet de la section Commandes ; les livraisons ont leur page (/admin/livraisons), et une vente au
// magasin, encaissée sur place, n'a pas d'étapes. En colonnes depuis le 23/12, comme les livraisons : À appeler, Avance
// attendue, Confirmée. Une réservation récupérée, annulée ou expirée se retrouve dans l'historique.
export default function AdminOrdersPage() {
  return (
    <Suspense>
      <OrdersList />
    </Suspense>
  );
}

function OrdersList() {
  const router = useRouter();
  const params = useSearchParams();
  const rawType = params.get("type");
  const pickups = rawType === "pickup";
  const [filter, setFilter] = useState(NO_FILTER);
  const [listOpen, setListOpen] = useState(false);
  const orderWindow = useOrderWindow();
  const acknowledged = useAcknowledged();
  const q = filter.q.trim();
  const { data, error, isFetching, fulfilledTimeStamp } = useAdminOrdersQuery(
    { status: "reserved", type: "pickup", q: q || undefined, sort: filter.sort, page: 1, limit: 50 },
    { pollingInterval: 30_000, skip: !pickups },
  );

  // Un ancien lien (`/admin/commandes?status=pending`, un type de livraison ou de vente au magasin, ou
  // rien) mène à l'endroit où l'on gère cette commande.
  useEffect(() => {
    if (pickups) return;
    router.replace(rawType === "in_store" ? "/admin/statistiques?voir=ventes&type=in_store" : ordersHref(params.get("status") ?? undefined));
  }, [pickups, rawType, params, router]);

  if (!pickups) return <Loading />;

  return (
    <div className="space-y-4">
      <PageActions>
        <HeadButton icon={ListIcon} label="Liste des réservations" onClick={() => setListOpen(true)} />
      </PageActions>
      <PendingList scope="pickup" />
      <OrdersToolbar filter={filter} onChange={setFilter} searchLabel="Chercher une réservation" />
      {error ? (
        <p role="alert" className="field-error">
          {errorMessage(error)}
        </p>
      ) : (
        <StepBoard
          columns={data && reservationColumns(data.data, acknowledged)}
          busy={isFetching}
          searching={q !== ""}
          hidden={data ? Math.max(0, data.pagination.total - data.data.length) : 0}
          amount={(order) => order.total}
          card={(order) => <OrderCard order={order} now={fulfilledTimeStamp} onOpen={orderWindow.open} />}
        />
      )}
      <EditDialog open={listOpen} title="Liste des réservations" size="md" onClose={() => setListOpen(false)}>
        <SessionLists scope="pickup" type="pickup" />
      </EditDialog>
      <OrderWindow id={orderWindow.id} onClose={orderWindow.close} />
    </div>
  );
}
