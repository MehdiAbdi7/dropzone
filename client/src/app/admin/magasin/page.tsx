"use client";

import ConditionBadge from "@/features/admin/ui/ConditionBadge";
import { useState, type FormEvent } from "react";
import { PackageIcon } from "@/components/ui/icons";
import { useTodaySalesQuery } from "@/features/admin/api/historyApi";
import { useLazyFindPickupQuery, useValidatePickupMutation, type AdminOrder } from "@/features/admin/api/ordersApi";
import HistoryOrders from "@/features/admin/history/HistoryOrders";
import OrderWindow from "@/features/admin/orders/OrderWindow";
import Loading from "@/features/admin/ui/Loading";
import { useOrderWindow } from "@/features/admin/orders/useOrderWindow";
import PaymentChoice from "@/features/admin/ui/PaymentChoice";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import type { PaymentMethod } from "@/types/api";

// Le compte Magasin (16/12) : le PC de la caisse ne suit pas les commandes du site, mais il remet une réservation au
// client qui vient la chercher, et rouvre un ticket d'une vente du jour. Ni total, ni graphique, ni autre date.
export default function StoreDayPage() {
  const sales = useTodaySalesQuery();
  const orderWindow = useOrderWindow();

  return (
    <div className="stats min-w-0 space-y-4">
      <Pickup onDone={orderWindow.open} />
      {sales.error ? (
        <p role="alert" className="field-error">
          {errorMessage(sales.error, "La liste du jour demande du réseau.")}
        </p>
      ) : null}
      {sales.data ? <HistoryOrders orders={sales.data.orders} onOpen={orderWindow.open} /> : sales.error ? null : <Loading />}
      <OrderWindow id={orderWindow.id} onClose={orderWindow.close} details />
    </div>
  );
}

// « Remettre une réservation » : son numéro, ce que le client vient chercher et ce qu'il reste à payer.
function Pickup({ onDone }: { onDone: (id: number) => void }) {
  const [number, setNumber] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [found, setFound] = useState<AdminOrder | null>(null);
  const [find, search] = useLazyFindPickupQuery();
  const [pickup, payment] = useValidatePickupMutation();
  const error = search.error ?? payment.error;

  async function onSearch(event: FormEvent) {
    event.preventDefault();
    if (!number.trim()) return;
    payment.reset();
    const result = await find(number.trim());
    setFound(result.data ?? null);
  }

  async function handOver(order: AdminOrder) {
    try {
      await pickup({ id: order.id, method }).unwrap();
      setFound(null);
      setNumber("");
      // La vente faite s'ouvre : le ticket et la garantie sont à un toucher.
      onDone(order.id);
    } catch {
      // L'erreur s'affiche sous le formulaire ; la réservation reste à l'écran.
    }
  }

  return (
    <section className="card space-y-3 p-4" aria-label="Remettre une réservation">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="tone-icon" data-tone="blue" aria-hidden="true">
            <PackageIcon size={20} />
          </span>
          <div className="min-w-0">
            <h2 className="text-base">Remettre une réservation</h2>
            <p className="text-sm text-ink-muted">Le client est là ? Tapez le numéro de sa réservation.</p>
          </div>
        </div>
        <form onSubmit={onSearch} className="flex gap-2 md:w-96">
          <input
            className="input min-w-0 flex-1"
            inputMode="numeric"
            autoComplete="off"
            aria-label="Numéro de la réservation"
            placeholder="Numéro"
            value={number}
            onChange={(event) => setNumber(event.target.value)}
          />
          <button type="submit" className="btn btn-secondary shrink-0" disabled={search.isFetching || !number.trim()}>
            {search.isFetching ? "Recherche…" : "Chercher"}
          </button>
        </form>
      </div>
      {found ? (
        <div className="space-y-2 border-t border-line pt-3">
          <p className="font-bold break-words">
            {found.reference} · {found.fullName} · {found.phone}
          </p>
          <ul className="text-sm">
            {found.items.map((item) => (
              <li key={item.id} className="break-words">
                {item.quantity} × {item.name} <ConditionBadge condition={item.condition} />
              </li>
            ))}
          </ul>
          <p className="font-display text-xl font-extrabold tabular-nums">À payer : {formatPrice(found.total - found.paid)}</p>
          <PaymentChoice value={method} onChange={setMethod} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" disabled={payment.isLoading} onClick={() => handOver(found)}>
              {payment.isLoading ? "Enregistrement…" : "Remettre et encaisser"}
            </button>
          </div>
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="field-error">
          {errorMessage(error)}
        </p>
      ) : null}
    </section>
  );
}
