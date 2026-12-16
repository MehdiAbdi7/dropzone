"use client";

import { useState, type FormEvent } from "react";
import { PAYMENT_METHOD_LABELS } from "@/config/catalog";
import { useTodaySalesQuery } from "@/features/admin/api/historyApi";
import { useLazyFindPickupQuery, useValidatePickupMutation, type AdminOrder } from "@/features/admin/api/ordersApi";
import HistoryOrders from "@/features/admin/history/HistoryOrders";
import OrderWindow from "@/features/admin/orders/OrderWindow";
import { useOrderWindow } from "@/features/admin/orders/useOrderWindow";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import type { PaymentMethod } from "@/types/api";

const METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];

// Le compte Magasin (16/12) : le PC de la caisse ne suit pas les commandes du site, mais il remet une réservation au
// client qui vient la chercher, et rouvre un ticket d'une vente du jour. Ni total, ni graphique, ni autre date.
export default function StoreDayPage() {
  const sales = useTodaySalesQuery();
  const orderWindow = useOrderWindow();

  return (
    <div className="stats min-w-0 max-w-7xl space-y-4">
      <h1 className="text-2xl sm:text-3xl">Ventes du jour</h1>
      <Pickup onDone={orderWindow.open} />
      {sales.error ? (
        <p role="alert" className="field-error">
          {errorMessage(sales.error)}
        </p>
      ) : null}
      {sales.data ? <HistoryOrders orders={sales.data.orders} onOpen={orderWindow.open} /> : sales.error ? null : <p className="text-ink-muted">Chargement…</p>}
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
      <h2 className="text-lg">Remettre une réservation</h2>
      <form onSubmit={onSearch} className="flex flex-wrap gap-2">
        <input
          className="input min-w-0 flex-1 sm:max-w-xs"
          inputMode="numeric"
          autoComplete="off"
          aria-label="Numéro de la réservation"
          placeholder="Numéro de la réservation"
          value={number}
          onChange={(event) => setNumber(event.target.value)}
        />
        <button type="submit" className="btn btn-secondary" disabled={search.isFetching || !number.trim()}>
          {search.isFetching ? "Recherche…" : "Chercher"}
        </button>
      </form>
      {found ? (
        <div className="space-y-2 border-t border-line pt-3">
          <p className="font-bold break-words">
            {found.reference} · {found.fullName} · {found.phone}
          </p>
          <ul className="text-sm">
            {found.items.map((item) => (
              <li key={item.id} className="break-words">
                {item.quantity} × {item.name}
              </li>
            ))}
          </ul>
          <p className="font-display text-xl font-extrabold tabular-nums">À payer : {formatPrice(found.total - found.paid)}</p>
          <div className="flex flex-wrap gap-2">
            <select className="input w-auto" aria-label="Moyen de paiement" value={method} onChange={(event) => setMethod(event.target.value as PaymentMethod)}>
              {METHODS.map((value) => (
                <option key={value} value={value}>
                  {PAYMENT_METHOD_LABELS[value]}
                </option>
              ))}
            </select>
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
