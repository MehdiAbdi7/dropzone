"use client";

import { useState } from "react";
import { SearchIcon, UsersIcon } from "@/components/ui/icons";
import { useCustomersQuery, type CustomerSort } from "@/features/admin/api/ordersApi";
import OrdersPagination from "@/features/admin/orders/OrdersPagination";
import EmptyState from "@/features/admin/ui/EmptyState";
import Loading from "@/features/admin/ui/Loading";
import SearchField from "@/features/admin/ui/SearchField";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";

// La liste des clients, en lecture seule. Depuis le 13/12 (demande de Mehdi), on la trie : les plus récents (par défaut), les
// plus anciens, par nom de A à Z, ou les fidèles (le plus de commandes d'abord).
const SORTS: { value: CustomerSort; label: string }[] = [
  { value: "recent", label: "Récents" },
  { value: "oldest", label: "Anciens" },
  { value: "name", label: "A à Z" },
  { value: "orders", label: "Fidèles" },
];

export default function CustomersPage() {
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
          placeholder="Nom, email ou téléphone…"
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
          title={q ? "Aucun client trouvé" : "Aucun client inscrit"}
          text={q ? "Essayez le nom, l'email ou le téléphone." : "Un client qui crée son compte sur la boutique s'affichera ici."}
        />
      ) : (
        <>
          {/* Téléphone et tablette : une carte par client ; le tableau dès 1024 px. */}
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:hidden">
            {data.data.map((customer) => (
              <li key={customer.id} className="card flex items-center gap-3 p-3.5">
                <span className="admin-avatar" aria-hidden="true">
                  {initials(customer)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">
                    {customer.firstName} {customer.lastName}
                  </span>
                  <span className="block truncate text-xs text-ink-muted">{customer.email}</span>
                  <span className="block text-xs text-ink-muted">
                    {[customer.phone, customer.addressWilaya].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <OrderCount count={customer._count.orders} />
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
                  <th scope="col">Inscrit le</th>
                  <th scope="col" className="text-right">
                    Commandes
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((customer) => (
                  <tr key={customer.id}>
                    <td>
                      <span className="flex items-center gap-3">
                        <span className="admin-avatar" aria-hidden="true">
                          {initials(customer)}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-bold">
                            {customer.firstName} {customer.lastName}
                          </span>
                          <span className="block text-xs text-ink-muted">{customer.email}</span>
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
          <OrdersPagination page={data.pagination.page} pages={data.pagination.pages} onChange={setPage} />
        </>
      )}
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
