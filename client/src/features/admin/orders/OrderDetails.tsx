"use client";

import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { DialogFooter } from "@/components/ui/DialogFooter";
import { STATUS_LABELS } from "@/config/catalog";
import { useDeleteOrderMutation, type AdminOrder } from "@/features/admin/api/ordersApi";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import OrderEvents from "./OrderEvents";
import { ArticlesCard } from "./OrderArticles";
import { Amounts, ClientSheet } from "./OrderInfo";
import OrderMoney from "./OrderMoney";
import OrderTradeIn from "./OrderTradeIn";
import { OpenCashButton } from "@/features/admin/cash/CashDialogContext";
import { useAdminRole } from "@/features/admin/AdminRoleContext";

// L'onglet « Détails » de la fenêtre d'une commande : le client, les montants, les articles, l'argent,
// les traces, et les deux actions qui valent à n'importe quelle étape : modifier (après coup, avec
// stock, argent et trace qui suivent) et supprimer.
export default function OrderDetails({ order, onEdit, onDeleted }: { order: AdminOrder; onEdit: () => void; onDeleted: () => void }) {
  // Modifier et supprimer une vente : le Gérant seul (16/12). L'API les refuse aux autres.
  const isAdmin = useAdminRole() === "admin";
  const [deleteOrder, deleteState] = useDeleteOrderMutation();
  const closed = order.status === "cancelled" || order.status === "expired" || order.status === "returned";

  async function remove() {
    try {
      await deleteOrder(order.id).unwrap();
      onDeleted();
    } catch {
      // L'erreur RTK Query est affichée sous les boutons.
    }
  }

  return (
    <div className="space-y-6">
      <div className="window-cols">
        <ClientSheet order={order} full />
        <div className="space-y-4">
          <ArticlesCard order={order} />
          <Amounts order={order} />
        </div>
      </div>
      {order.tradeIns.length > 0 ? <OrderTradeIn tradeIns={order.tradeIns} /> : null}
      <OrderMoney order={order} />
      <OrderEvents events={order.events} />
      {isAdmin ? (
        <DialogFooter>
          <ConfirmDialog
            trigger="Supprimer"
            triggerClassName="btn btn-danger mr-auto"
            title={`Supprimer la commande ${order.reference} ?`}
            confirmLabel="Supprimer la commande"
            onConfirm={remove}
          >
            Le stock de chaque article, cadeaux compris, est rendu
            {order.status === "cancelled" || order.status === "expired" ? " (déjà fait : la commande est " + STATUS_LABELS[order.status] + ")" : ""}.
            {order.paid !== 0
              ? ` Les ${formatPrice(order.paid)} encaissés sont rendus dans la caisse d'aujourd'hui, qui doit être ouverte.`
              : " Rien n'a été encaissé."}{" "}
            {order.tradeIns.length > 0 ? " Les produits repris sont retirés de la liste des reprises (impossible si l'un d'eux est déjà en vente)." : ""}{" "}
            La commande disparaît, une trace reste dans l&apos;historique.
          </ConfirmDialog>
          {/* Un échange ne se modifie pas : il lie un téléphone donné, un téléphone repris et une différence d'argent. On le
              supprime et on le refait. */}
          {!closed && order.type !== "exchange" ? (
            <button type="button" className="btn btn-secondary" onClick={onEdit}>
              Modifier
            </button>
          ) : null}
          {deleteState.error ? (
            <p role="alert" className="field-error w-full">
              {errorMessage(deleteState.error)}
              {errorMessage(deleteState.error).includes("journée de caisse") ? (
                <>
                  {" "}
                  <OpenCashButton className="underline">Ouvrir la caisse</OpenCashButton>
                </>
              ) : null}
            </p>
          ) : null}
        </DialogFooter>
      ) : null}
    </div>
  );
}
