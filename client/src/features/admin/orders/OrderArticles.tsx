"use client";

import ConditionBadge from "@/features/admin/ui/ConditionBadge";
import type { ReactNode } from "react";
import { useState } from "react";
import { ArrowRightIcon } from "@/components/ui/icons";
import DevicePhoto from "@/features/admin/ui/DevicePhoto";
import type { AdminOrder } from "@/features/admin/api/ordersApi";
import EditDialog from "@/features/admin/products/EditDialog";
import { reductionText } from "@/features/admin/sales/ticket";
import { reportRows } from "@/features/orders/orderLines";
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
            <DevicePhoto name={item.name} src={item.image ?? null} alt="" sizes="80px" />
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

      <EditDialog open={!!opened} title={opened?.name ?? "Article"} size={opened?.conditionReport ? "lg" : "sm"} onClose={() => setOpenId(null)}>
        {opened ? <ArticleSheet item={opened} /> : null}
      </EditDialog>
    </section>
  );
}

// L'état d'une occasion, à confirmer au client pendant l'appel (30/12, demande de Mehdi) : une ligne par information, chaque
// défaut, limitation et pièce changée dans sa pastille. L'origine et la référence sont déjà dans la fiche à côté.
const TONES: Record<string, string> = { Défauts: "red", Limitations: "red", Remplacé: "blue" };

function ConditionCard({ report }: { report: string }) {
  const rows = reportRows(report).filter(({ label }) => label !== "Origine" && label !== "Réf.");
  return (
    <section className="card p-4 max-[899px]:-order-1" aria-labelledby="article-state">
      <h3 id="article-state" className="font-display text-base font-bold">
        État à confirmer avec le client
      </h3>
      <dl className="facts">
        {rows.map(({ label, value }) => (
          <div key={label}>
            <dt>{label === "Remplacé" ? "Pièces changées" : label}</dt>
            <dd>
              {label in TONES && !/^(Aucune?|Rien)$/.test(value) ? (
                <span className="flex flex-wrap justify-end gap-1.5">
                  {value.split(", ").map((one) => (
                    <span key={one} className="tone-pill text-left text-sm whitespace-normal" data-tone={TONES[label]}>
                      {one}
                    </span>
                  ))}
                </span>
              ) : value === "Rien" ? (
                "Aucune"
              ) : (
                value
              )}
            </dd>
          </div>
        ))}
      </dl>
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
    ["Batterie", !item.conditionReport && item.batteryHealth != null ? `${item.batteryHealth} %` : null],
    ["IMEI / N° de série", item.serialNumber],
    ["Garantie", item.warrantyMonths ? `${item.warrantyMonths} mois` : null],
    ["Référence", item.reference],
    ["Quantité", String(item.quantity)],
  ];
  const reduction = reductionLine(item);

  // Sur une seule colonne : la photo, l'état, puis la fiche (30/12, demande de Mehdi).
  const sheet = (
    <div className={item.conditionReport ? "space-y-2 max-[899px]:contents" : "space-y-2"}>
      {item.image ? (
        <div className={`stage-photo w-full ${item.conditionReport ? "h-36 max-[899px]:-order-2 min-[900px]:h-44" : "h-52"}`}>
          <DevicePhoto name={item.name} src={item.image} alt={item.name} sizes="500px" />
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
    </div>
  );

  return (
    <>
      {item.conditionReport ? (
        <div className="window-cols">
          {sheet}
          <ConditionCard report={item.conditionReport} />
        </div>
      ) : (
        sheet
      )}
      <p className="amount-line">
        <span className="text-sm text-ink-muted">{reduction}</span>
        <strong>{priceText(item)}</strong>
      </p>
    </>
  );
}
