"use client";

import { Suspense, useState } from "react";
import { SearchIcon, UsersIcon } from "@/components/ui/icons";
import { useCustomersQuery, type Customer, type CustomerSort } from "@/features/admin/api/ordersApi";
import Pagination from "@/components/ui/Pagination";
import CustomerOrdersDialog from "@/features/admin/customers/CustomerOrdersDialog";
import OrderWindow from "@/features/admin/orders/OrderWindow";
import { useOrderWindow } from "@/features/admin/orders/useOrderWindow";
import EmptyState from "@/features/admin/ui/EmptyState";
import Loading from "@/features/admin/ui/Loading";
import SearchField from "@/features/admin/ui/SearchField";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";

// La liste des clients (inscrits, et ceux qui ont commandé sans compte), en lecture seule ; un clic sur un client montre ses commandes. Depuis le 13/12 (demande de Mehdi), on la trie : les plus récents (par défaut), les
// plus anciens, par nom de A à Z, ou les fidèles (le plus de commandes d'abord).
const SORTS: { value: CustomerSort; label: string }[] = [
  { value: "recent", label: "Récents" },
  { value: "oldest", label: "Anciens" },
  { value: "name", label: "A à Z" },
  { value: "orders", label: "Fidèles" },
];

export default function CustomersPage() {
  // La commande ouverte vit dans l'adresse (useOrderWindow) : il faut un <Suspense>.
  return (
    <Suspense fallback={<Loading />}>
      <Customers />
    </Suspense>
  );
}

function Customers() {
  const [opened, setOpened] = useState<Customer | null>(null);
  const orderWindow = useOrderWindow();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<CustomerSort>("recent");
  // « Récents » ne s'envoie pas : c'est le défaut du serveur, et l'adresse reste celle gardée pour le hors ligne.
  const { data, error } = useCustomersQuery({ q: q || undefined, page, sort: sort === "recent" ? undefined : sort });

  return (
    <div className="space-y-4">
      <div className="tools">
        <div role="group" aria-label="Trier les clients" className="segmented">
          {SORTS.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={sort === item.value}
              onClick={() => {
                setSort(item.value);
                setPage(1);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
        <SearchField
          label="Chercher un client"
          placeholder="Nom, téléphone ou n° de commande…"
          value={q}
          onChange={(value) => {
            setQ(value);
            setPage(1);
          }}
        />
      </div>

      {error ? (
        <p role="alert" className="field-error">
          {errorMessage(error)}
        </p>
      ) : !data ? (
        <Loading />
      ) : data.data.length === 0 ? (
        <EmptyState
          icon={q ? SearchIcon : UsersIcon}
          title={q ? "Aucun client trouvé" : "Aucun client pour le moment"}
          text={q ? "Essayez le nom, le téléphone ou le numéro de commande." : "Un client s'affichera ici dès sa première commande ou son inscription."}
        />
      ) : (
        <>
          {/* Téléphone et tablette : une carte par client ; le tableau dès 1024 px. */}
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:hidden">
            {data.data.map((customer) => (
              <li key={customer.id}>
                <button type="button" className="card flex w-full items-center gap-3 p-3.5 text-left hover:border-blue" onClick={() => setOpened(customer)}>
                <span className="admin-avatar" aria-hidden="true">
                  {initials(customer)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">
                    {customer.firstName} {customer.lastName}
                  </span>
                  <span className="block truncate text-xs text-ink-muted">{customer.email || "Sans compte"}</span>
                  <span className="block text-xs text-ink-muted">
                    {[customer.phone, customer.addressWilaya].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <OrderCount count={customer._count.orders} />
                </button>
              </li>
            ))}
          </ul>

          <div className="card hidden overflow-hidden lg:block">
            <table className="admin-table admin-table-static">
              <thead>
                <tr>
                  <th scope="col">Client</th>
                  <th scope="col">Téléphone</th>
                  <th scope="col">Wilaya</th>
                  <th scope="col">Client depuis</th>
                  <th scope="col" className="text-right">
                    Commandes
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((customer) => (
                  // Toute la ligne s'ouvre à la souris ; au clavier, c'est le nom.
                  <tr key={customer.id} className="cursor-pointer" onClick={() => setOpened(customer)}>
                    <td>
                      <span className="flex items-center gap-3">
                        <span className="admin-avatar" aria-hidden="true">
                          {initials(customer)}
                        </span>
                        <span className="min-w-0">
                          <button type="button" className="block text-left font-bold hover:text-blue-ink">
                            {customer.firstName} {customer.lastName}
                          </button>
                          <span className="block text-xs text-ink-muted">{customer.email || "Sans compte"}</span>
                        </span>
                      </span>
                    </td>
                    <td className="tabular-nums">{customer.phone}</td>
                    <td>{customer.addressWilaya ?? "—"}</td>
                    <td className="text-ink-muted">{formatDate(customer.createdAt)}</td>
                    <td className="text-right">
                      <OrderCount count={customer._count.orders} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.pagination.page} pages={data.pagination.pages} onChange={setPage} />
        </>
      )}
      {opened ? <CustomerOrdersDialog customer={opened} onClose={() => setOpened(null)} onOpen={orderWindow.open} /> : null}
      <OrderWindow id={orderWindow.id} onClose={orderWindow.close} />
    </div>
  );
}

const initials = ({ firstName, lastName }: { firstName: string; lastName: string }) => `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || "?";

// Le nombre de commandes d'un client : gris à zéro, bleu dès la première.
function OrderCount({ count }: { count: number }) {
  return (
    <span className="tone-pill shrink-0" data-tone={count > 0 ? "blue" : "muted"}>
      {count} commande{count > 1 ? "s" : ""}
    </span>
  );
}
