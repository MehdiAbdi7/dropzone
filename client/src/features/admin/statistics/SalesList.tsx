"use client";

import { useState } from "react";
import { STATUS_LABELS } from "@/config/catalog";
import type { HistoryOrder } from "@/features/admin/api/historyApi";
import { dayText, methodsText, TYPE_SHORT } from "@/features/admin/history/HistoryOrders";
import { formatPrice } from "@/lib/format";

const PAGE = 20;
const UNSOLD = ["cancelled", "expired", "returned"];

export const soldBetween = (orders: HistoryOrder[], from: string, to: string) =>
  orders.filter((order) => order.saleDate !== null && order.saleDate >= from && order.saleDate <= to && !UNSOLD.includes(order.status));

const productText = (product: HistoryOrder["products"][number]) =>
  [`${product.quantity} × ${product.name}`, ...Object.values(product.options ?? {}), product.gift ? "cadeau" : ""].filter(Boolean).join(" · ");

// Chaque vente avec son client, ce qu'il a acheté et le prix (demande du patron). Toucher une ligne ouvre la commande,
// avec tous les détails du produit.
export default function SalesList({ orders, onOpen }: { orders: HistoryOrder[]; onOpen: (id: number) => void }) {
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);
  const needle = query.trim().toLowerCase();
  const found = needle
    ? orders.filter((order) =>
        [order.fullName, order.phone, order.reference, ...order.products.map(productText)].join(" ").toLowerCase().includes(needle),
      )
    : orders;

  return (
    <section aria-labelledby="sales-title" className="space-y-3">
      <h2 id="sales-title" className="text-xl">
        Ventes ({found.length})
      </h2>
      <label className="sr-only" htmlFor="sales-search">
        Chercher une vente
      </label>
      <input
        id="sales-search"
        className="input"
        type="search"
        placeholder="Client, téléphone, produit ou numéro"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setShown(PAGE);
        }}
      />
      {found.length === 0 ? (
        <p className="card p-4 text-ink-muted">Aucune vente.</p>
      ) : (
        <ul className="card divide-y divide-line">
          {found.slice(0, shown).map((order) => (
            <li key={order.id}>
              <button type="button" onClick={() => onOpen(order.id)} className="flex w-full items-start justify-between gap-3 p-3 text-left text-sm">
                <span className="min-w-0">
                  <span className="block font-semibold">
                    {order.fullName} · {order.phone}
                  </span>
                  {order.products.map((product, index) => (
                    <span key={index} className="block">
                      {productText(product)}
                    </span>
                  ))}
                  <span className="block text-xs text-ink-muted">
                    <span className="font-semibold text-blue-ink">{order.reference}</span> · {dayText(order.saleDate ?? order.businessDate)} ·{" "}
                    {TYPE_SHORT[order.type]} · {STATUS_LABELS[order.status]} · {methodsText(order)}
                  </span>
                </span>
                <span className="shrink-0 font-bold tabular-nums">{formatPrice(order.total)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {found.length > shown ? (
        <button type="button" className="btn btn-secondary btn-small" onClick={() => setShown(shown + PAGE)}>
          Voir la suite
        </button>
      ) : null}
    </section>
  );
}
