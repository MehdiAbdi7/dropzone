"use client";

import { ORDER_TYPE_LABELS, STATUS_LABELS } from "@/config/catalog";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useAdminRole } from "@/features/admin/AdminRoleContext";
import { useCustomerOrdersQuery, useDeleteCustomerMutation, type Customer } from "@/features/admin/api/ordersApi";
import EditDialog from "@/features/admin/products/EditDialog";
import Loading from "@/features/admin/ui/Loading";
import { errorMessage } from "@/lib/errors";
import { formatDate, formatPrice } from "@/lib/format";

// Les commandes d'un client (26/12, demande de Mehdi) : ce qu'il a acheté, puis chaque commande, de la plus récente à la plus
// ancienne. Un clic ouvre la commande dans sa fenêtre habituelle, par-dessus celle-ci.
export default function CustomerOrdersDialog({ customer, onClose, onOpen }: { customer: Customer; onClose: () => void; onOpen: (orderId: number) => void }) {
  const [deleteCustomer, deletion] = useDeleteCustomerMutation();
  // Effacé : plus rien à relire, la fenêtre se ferme.
  const { data, error } = useCustomerOrdersQuery(customer.id, { skip: deletion.isLoading || deletion.isSuccess });
  // Seul le Gérant supprime (le serveur le vérifie) ; le Magasin consulte.
  const owner = useAdminRole() === "admin";
  const count = customer._count.orders;

  async function remove() {
    // Un refus reste affiché dans la fenêtre.
    if (await deleteCustomer(customer.id).unwrap().then(() => true, () => false)) onClose();
  }

  return (
    <EditDialog
      open
      size="md"
      title={`${customer.firstName} ${customer.lastName}`}
      sub={[customer.phone, customer.addressWilaya, customer.email].filter(Boolean).join(" · ")}
      onClose={onClose}
    >
      {error ? (
        <p role="alert" className="field-error">
          {errorMessage(error)}
        </p>
      ) : !data ? (
        <Loading />
      ) : data.orders.length === 0 ? (
        <p className="text-sm text-ink-muted">Aucune commande pour le moment.</p>
      ) : (
        <>
          <p className="tone-note" data-tone="blue">
            {data.bought.count > 0
              ? `${data.bought.count} commande${data.bought.count > 1 ? "s" : ""} aboutie${data.bought.count > 1 ? "s" : ""}, ${formatPrice(data.bought.total)} achetés`
              : "Aucun achat abouti pour le moment"}
          </p>
          <ul className="space-y-2">
            {data.orders.map((order) => (
              <li key={order.id}>
                <button type="button" className="card flex w-full flex-col gap-1.5 p-3 text-left hover:border-blue" onClick={() => onOpen(order.id)}>
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold">
                      N° {order.reference ?? order.number} <span className="text-sm font-semibold text-ink-muted">· {formatDate(order.createdAt)}</span>
                    </span>
                    <span className="font-bold tabular-nums">{formatPrice(order.total)}</span>
                  </span>
                  <span className="break-words text-sm text-ink-muted">
                    {order.items.map((item) => (item.quantity > 1 ? `${item.quantity} × ${item.name}` : item.name)).join(", ")}
                  </span>
                  <span className="flex flex-wrap gap-2">
                    <span className="tone-pill" data-tone="blue">{STATUS_LABELS[order.status]}</span>
                    <span className="tone-pill" data-tone="muted">{ORDER_TYPE_LABELS[order.type]}</span>
                    {order.withoutAccount ? (
                      <span className="tone-pill" data-tone="muted" title="Passée sans compte, avec le même numéro de téléphone">
                        Sans compte
                      </span>
                    ) : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {owner ? (
        <div className="space-y-2 pt-3">
          {deletion.error ? (
            <p role="alert" className="field-error">
              {errorMessage(deletion.error)}
            </p>
          ) : null}
          <ConfirmDialog trigger="Supprimer ce client" title="Supprimer ce client ?" confirmLabel="Tout supprimer" onConfirm={remove}>
            {customer.withoutAccount ? "" : "Son compte et "}
            {count > 1 ? `ses ${count} commandes` : count === 1 ? "sa commande" : "aucune commande"} : la garantie disparaît, les produits reviennent en
            stock et l&apos;argent encaissé est retiré. La suppression ne se défait pas.
          </ConfirmDialog>
        </div>
      ) : null}
    </EditDialog>
  );
}
