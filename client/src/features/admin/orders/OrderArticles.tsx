"use client";

import ConditionBadge from "@/features/admin/ui/ConditionBadge";
import type { ReactNode } from "react";
import { useState } from "react";
import { ArrowRightIcon } from "@/components/ui/icons";
import ProductImage from "@/components/ui/ProductImage";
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
        <button key={item.id} type="button" onClick={() => setOpenId(item.id)} className="card flex w-full items-center gap-3.5 p-2.5 pr-4 text-left text-sm">
          <span className="stage-photo size-20">
            <ProductImage offline src={item.image ?? null} alt="" sizes="80px" />
          </span>
          <span className="min-w-0 flex-1 space-y-0.5">
            <span className="admin-title block font-display font-bold">
              {item.quantity} × {item.name}
            </span>
            <span className="flex flex-wrap items-center gap-1.5 text-ink-muted">
              {item.isGift ? null : <ConditionBadge condition={item.condition} />}
              {summary(item)}
            </span>
            <span className="block font-bold">{priceText(item)}</span>
          </span>
          <ArrowRightIcon size={18} className="shrink-0 text-blue-ink" />
        </button>
      ))}

      <EditDialog open={!!opened} title={opened?.name ?? "Article"} size="sm" onClose={() => setOpenId(null)}>
        {opened ? <ArticleSheet item={opened} /> : null}
      </EditDialog>
    </section>
  );
}

function ArticleSheet({ item }: { item: Item }) {
  // L'écran n'est utile que pour reconnaître un PC.
  const screen = "Processeur" in item.options ? item.screen : null;
  const facts: [string, ReactNode][] = [
    ...orderedEntries(item.options, SHEET_ORDER),
    ["Écran", screen],
    ["Pays d'origine", item.origin],
    ["État", item.isGift ? "Article offert" : <ConditionBadge condition={item.condition} />],
    ["Batterie", item.batteryHealth != null ? `${item.batteryHealth} %` : null],
    ["IMEI / N° de série", item.serialNumber],
    ["Garantie", item.warrantyMonths ? `${item.warrantyMonths} mois` : null],
    ["Référence", item.reference],
    ["Quantité", String(item.quantity)],
  ];
  const reduction = reductionLine(item);

  return (
    <>
      {item.image ? (
        <div className="stage-photo h-52 w-full">
          <ProductImage offline src={item.image} alt={item.name} sizes="500px" />
        </div>
      ) : null}
      <dl className="facts">
        {facts.map(([label, value]) =>
          value ? (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ) : null,
        )}
      </dl>
      {item.conditionReport ? <p className="text-sm text-ink-muted">{item.conditionReport}</p> : null}
      <p className="amount-line">
        <span className="text-sm text-ink-muted">{reduction}</span>
        <strong>{priceText(item)}</strong>
      </p>
    </>
  );
}
