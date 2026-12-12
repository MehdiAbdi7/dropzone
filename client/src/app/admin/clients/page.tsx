"use client";

import { useState } from "react";
import { SearchIcon } from "@/components/ui/icons";
import { useCustomersQuery, type CustomerSort } from "@/features/admin/api/ordersApi";
import { formatDate } from "@/lib/format";

// La liste des clients, en lecture seule. Depuis le 13/12 (demande de Mehdi), on la trie : les plus récents (par défaut), les
// plus anciens, par nom de A à Z, ou ceux qui ont le plus de commandes.
const SORTS: { value: CustomerSort; label: string }[] = [
  { value: "recent", label: "Récents" },
  { value: "oldest", label: "Anciens" },
  { value: "name", label: "A à Z" },
  { value: "orders", label: "Plus de commandes" },
];

export default function CustomersPage() {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<CustomerSort>("recent");
  // « Récents » ne s'envoie pas : c'est le défaut du serveur, et l'adresse reste celle gardée pour le hors ligne.
  const { data } = useCustomersQuery({ q: q || undefined, page, sort: sort === "recent" ? undefined : sort });

  return (
    <div className="space-y-6">
      <h1 className="text-3xl">Clients</h1>
      <div className="card flex flex-col gap-3 p-3 sm:flex-row sm:flex-wrap sm:items-center">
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
        <label className="admin-search w-full sm:ml-auto sm:w-auto sm:min-w-48 sm:max-w-xs sm:flex-1">
          <span className="sr-only">Chercher un client</span>
          <SearchIcon size={18} />
          <input
            className="input"
            type="search"
            placeholder="Email, nom ou téléphone…"
            value={q}
            onChange={(event) => {
              setQ(event.target.value);
              setPage(1);
            }}
          />
        </label>
      </div>
      {/* Sur téléphone, une carte par client (05/11) ; le tableau revient à partir de 768 px. */}
      <ul className="space-y-2 md:hidden">
        {data?.data.map((customer) => (
          <li key={customer.id} className="card p-3">
            <div className="flex items-center gap-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">
                  {customer.firstName} {customer.lastName}
                </span>
                <span className="block truncate text-xs text-ink-muted">{customer.email}</span>
                <span className="block text-xs text-ink-muted">
                  {customer.phone} · {customer.addressWilaya ?? "—"} · inscrit le {formatDate(customer.createdAt)}
                </span>
              </span>
              <span className="shrink-0 text-center">
                <span className="block font-bold">{customer._count.orders}</span>
                <span className="text-xs text-ink-muted">cmd.</span>
              </span>
            </div>
          </li>
        ))}
        {data && data.data.length === 0 ? <li className="card p-6 text-ink-muted">Aucun client.</li> : null}
      </ul>

      <div className="card hidden overflow-x-auto md:block">
        <table className="table min-w-[820px]">
          <thead>
            <tr>
              <th scope="col">Client</th>
              <th scope="col">Téléphone</th>
              <th scope="col">Wilaya</th>
              <th scope="col">Inscrit le</th>
              <th scope="col">Commandes</th>
            </tr>
          </thead>
          <tbody>
            {data?.data.map((customer) => (
              <tr key={customer.id}>
                <td>
                  <strong>
                    {customer.firstName} {customer.lastName}
                  </strong>
                  <br />
                  <span className="text-ink-muted">{customer.email}</span>
                </td>
                <td>{customer.phone}</td>
                <td>{customer.addressWilaya ?? "—"}</td>
                <td>{formatDate(customer.createdAt)}</td>
                <td>{customer._count.orders}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {data && data.data.length === 0 ? <p className="p-6 text-ink-muted">Aucun client.</p> : null}
      </div>
      {data && data.pagination.pages > 1 ? (
        <div className="flex justify-center gap-3">
          <button type="button" className="btn btn-secondary btn-small" disabled={page === 1} onClick={() => setPage(page - 1)}>
            Précédente
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            disabled={page >= data.pagination.pages}
            onClick={() => setPage(page + 1)}
          >
            Suivante
          </button>
        </div>
      ) : null}
    </div>
  );
}
