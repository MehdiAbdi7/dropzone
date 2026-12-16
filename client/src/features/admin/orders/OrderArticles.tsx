"use client";

import { useState } from "react";
import ProductImage from "@/components/ui/ProductImage";
import { CONDITION_LABELS } from "@/config/catalog";
import type { AdminOrder } from "@/features/admin/api/ordersApi";
import EditDialog from "@/features/admin/products/EditDialog";
import { reductionText } from "@/features/admin/sales/ticket";
import { formatPrice, orderedEntries } from "@/lib/format";

type Item = AdminOrder["items"][number];

// L'ordre des caractéristiques : le processeur et la carte graphique d'un PC, puis la couleur, le stockage et la RAM ; le reste
// ensuite.
const SHEET_ORDER = ["Processeur", "Carte graphique", "Couleur", "Stockage", "RAM"];

// La ligne sous le nom : les valeurs choisies puis le pays. « RAM » est écrit : sans lui, on la confond avec le stockage.
const summary = (item: Item) =>
  [...orderedEntries(item.options, SHEET_ORDER).map(([key, value]) => (key === "RAM" ? `${value} RAM` : value)), item.origin].filter(Boolean).join(" · ");

const priceText = (item: Item) => (item.isGift ? "Offert" : formatPrice(item.unitPrice * item.quantity));

// La réduction accordée : prix catalogue → prix accordé, et par qui. Rien sans remise.
const reductionLine = (item: Item) =>
  !item.isGift && item.listPrice !== null && item.listPrice !== item.unitPrice
    ? `${reductionText({ listPrice: item.listPrice, unitPrice: item.unitPrice })}${item.grantedByName ? ` · accordée par ${item.grantedByName}` : ""}`
    : null;

// Les articles d'une commande (03/12, demande de Mehdi) : un bouton par article, avec sa photo et l'essentiel pour
// reconnaître le produit ; un toucher ouvre sa fiche dans une fenêtre, à lire au client pendant l'appel.
export function ArticlesCard({ order }: { order: AdminOrder }) {
  const [openId, setOpenId] = useState<number | null>(null);
  const opened = order.items.find((item) => item.id === openId);

  return (
    <section className="space-y-2" aria-label="Articles">
      {order.items.map((item) => (
        <button key={item.id} type="button" onClick={() => setOpenId(item.id)} className="card flex w-full items-center gap-3 p-3 text-left text-sm">
          <span className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-surface-2">
            <ProductImage src={item.image ?? null} alt="" sizes="80px" />
          </span>
          <span className="min-w-0 flex-1 space-y-0.5">
            <span className="admin-title block font-display font-bold">
              {item.quantity} × {item.name}
            </span>
            <span className="block text-ink-muted">
              {summary(item)}
            </span>
            <span className="flex flex-wrap items-center justify-between gap-x-3">
              <span className="font-semibold">{priceText(item)}</span>
              <span className="font-semibold text-blue-ink">Voir la fiche ›</span>
            </span>
          </span>
        </button>
      ))}

      <EditDialog open={!!opened} title={opened?.name ?? "Article"} size="sm" closeLabel="Fermer" onClose={() => setOpenId(null)}>
        {opened ? <ArticleSheet item={opened} /> : null}
      </EditDialog>
    </section>
  );
}

function ArticleSheet({ item }: { item: Item }) {
  // L'écran n'est utile que pour reconnaître un PC.
  const screen = "Processeur" in item.options ? item.screen : null;
  const facts: [string, string | null | undefined][] = [
    ...orderedEntries(item.options, SHEET_ORDER),
    ["Écran", screen],
    ["Pays d'origine", item.origin],
    ["État", item.isGift ? "Article offert" : CONDITION_LABELS[item.condition]],
    ["Batterie", item.batteryHealth != null ? `${item.batteryHealth} %` : null],
    ["IMEI / N° de série", item.serialNumber],
    ["Garantie", item.warrantyMonths ? `${item.warrantyMonths} mois` : null],
    ["Référence magasin", item.reference],
    ["Code produit", item.reference],
    ["Quantité", String(item.quantity)],
  ];
  const reduction = reductionLine(item);

  return (
    <>
      {item.image ? (
        <div className="relative h-52 overflow-hidden rounded-xl bg-surface-2">
          <ProductImage src={item.image} alt={item.name} sizes="500px" />
        </div>
      ) : null}
      <dl className="grid grid-cols-2 gap-2 text-sm">
        {facts.map(([label, value]) =>
          value ? (
            // Le code produit est long : il prend toute la largeur.
            <div key={label} className={`rounded-xl border border-line bg-surface p-3 ${label === "Code produit" ? "col-span-2" : ""}`}>
              <dt className="admin-title text-xs font-semibold">{label}</dt>
              <dd className="mt-0.5 font-semibold break-words">{value}</dd>
            </div>
          ) : null,
        )}
      </dl>
      {item.conditionReport ? <p className="rounded-xl border border-line bg-surface p-3 text-sm">{item.conditionReport}</p> : null}
      <p className="flex flex-wrap items-baseline justify-between gap-2 px-1">
        <span className="text-sm text-ink-muted">{reduction}</span>
        <span className="font-display text-lg font-bold">{priceText(item)}</span>
      </p>
    </>
  );
}
