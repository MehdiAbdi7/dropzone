"use client";

import { useMemo, type SetStateAction } from "react";
import { useCreateExchangeMutation, type ExchangeDone } from "@/features/admin/api/exchangeApi";
import { useCreatePhoneOrderMutation, type PhoneOrderDone } from "@/features/admin/api/phoneOrderApi";
import { useCreateSaleMutation, type SaleDone } from "@/features/admin/api/salesApi";
import {
  buildExchangeBody,
  buildTradeInBody,
  exchangeDifference,
  tradeInsProblem,
  tradeInsTotal,
} from "@/features/admin/exchange/exchange";
import { buildPhoneOrderBody, phoneOrderProblem, phoneOrderShipping, phoneOrderTotal } from "@/features/admin/sales/phoneOrder";
import { buildSaleBody, syncCatalogPrices, ticketProblem, ticketTotal, type TicketLine } from "@/features/admin/sales/ticket";
import { useCartPreviewQuery } from "@/features/orders/ordersApi";
import type { Paper } from "@/lib/documents/documents";
import type { ReturnedDevice } from "@/lib/tradeIn";
import type { CartLine } from "@/types/api";
import type { Mode, ModeState } from "./counter";

// L'écran de fin : un seul des trois, selon le mode.
export type Done = { sale: SaleDone } | { order: PhoneOrderDone } | { exchange: ExchangeDone };

// L'appareil rendu tel que le ticket l'écrit, depuis la fiche qui vient d'être saisie (y compris hors ligne).
function returnedDevice(draft: ModeState["tradeIns"][number]): ReturnedDevice {
  const { price, ...received } = buildTradeInBody(draft);
  return { modelName: `${draft.model!.brand} ${draft.model!.name}`, price, received };
}

// Le ticket d'un mode du comptoir : ce que le serveur en dit (cadeaux, limitations, stock), ce qui manque, le
// total, et l'envoi. La même logique pour les quatre modes ; l'écran, lui, est dans ModePanel.
export function useTicket(mode: Mode, state: ModeState, setState: (next: SetStateAction<ModeState>) => void) {
  const [createSale, saleState] = useCreateSaleMutation();
  const [createExchange, exchangeState] = useCreateExchangeMutation();
  const [createPhoneOrder, phoneState] = useCreatePhoneOrderMutation();
  const phoneOrder = mode === "delivery" || mode === "pickup";
  const { isLoading, error } = mode === "exchange" ? exchangeState : phoneOrder ? phoneState : saleState;
  const { lines, form, method, note, tradeIns } = state;

  // Le même calcul que la commande du site (retrait : pas de frais de livraison).
  const items = useMemo(() => lines.map(({ reference, quantity }) => ({ reference, quantity })), [lines]);
  const { data: preview } = useCartPreviewQuery(
    { items, fulfillment: phoneOrder ? state.phone.fulfillment : "pickup" },
    { skip: lines.length === 0 },
  );
  const gifts: CartLine[] = preview?.lines.filter((line) => line.isGift) ?? [];
  const limitations = preview?.limitations ?? [];
  // Le prix catalogue du ticket est aligné sur celui d'AUJOURD'HUI donné par le récapitulatif.
  const synced = useMemo(() => syncCatalogPrices(lines, preview?.lines.filter((line) => !line.isGift) ?? []), [lines, preview]);
  const shown = synced.lines;

  // La case des limitations est liée aux appareils qui les ont.
  const limitationsKey = limitations.map((item) => item.reference).join(",");
  const accepted = limitations.length > 0 && state.acceptedFor === limitationsKey;
  const alerts = [
    ...(synced.changed.length > 0
      ? [`Le prix catalogue a changé depuis la recherche : ${synced.changed.map((name) => `« ${name} »`).join(", ")}. Le ticket est à jour.`]
      : []),
    ...(preview?.notices ?? []),
    ...(preview?.lines.filter((line) => line.problem).map((line) => `« ${line.name} » : ${line.problem}`) ?? []),
  ];

  const total = ticketTotal(shown);
  // Le total lu au client : avec la livraison, sur la même base que le serveur.
  const toPay = mode === "delivery" && !Number.isNaN(total) ? phoneOrderTotal(total, state.phone) : total;
  const shipping = mode === "delivery" && !Number.isNaN(total) ? phoneOrderShipping(total, state.phone) : null;
  const estimatedFee = Number.isNaN(total) ? null : phoneOrderShipping(total, { ...state.phone, shippingFee: Number.NaN });
  const difference = mode === "exchange" ? exchangeDifference(total, tradeInsTotal(tradeIns)) : Number.NaN;

  const problem =
    ticketProblem(shown, form) ??
    (mode === "exchange" ? tradeInsProblem(tradeIns) : null) ??
    (phoneOrder ? phoneOrderProblem(state.phone) : null) ??
    (limitations.length > 0 && !accepted ? "Le client doit accepter les limitations des appareils reconditionnés." : null);

  const patchLine = (key: string, changes: Partial<TicketLine>) =>
    setState((current) => ({ ...current, lines: current.lines.map((line) => (line.key === key ? { ...line, ...changes } : line)) }));
  const removeLine = (key: string) => setState((current) => ({ ...current, lines: current.lines.filter((line) => line.key !== key) }));
  const accept = (value: boolean) => setState((current) => ({ ...current, acceptedFor: value ? limitationsKey : null }));

  // Ce qui s'imprime sur le ticket : les lignes encaissées et les cadeaux.
  const paperOf = (type: "in_store" | "exchange", reference: string, taken?: ReturnedDevice[]): Paper => ({
    reference,
    createdAt: new Date().toISOString(),
    type,
    status: "picked_up",
    fullName: form.fullName,
    phone: form.phone,
    items: [
      ...shown.map((line) => ({ name: line.name, options: line.options, condition: line.condition, quantity: line.quantity, unitPrice: line.unitPrice, isGift: false, warrantyMonths: line.hit.warrantyMonths, serialNumber: line.hit.serialNumber ?? null, reference: line.reference })),
      ...gifts.map((gift) => ({ name: gift.name, options: {}, condition: "new" as const, quantity: gift.quantity, unitPrice: 0, isGift: true })),
    ],
    shippingFee: 0,
    total,
    method,
    tradeIns: taken,
  });

  // null : rien n'est parti (il manque quelque chose, ou le serveur a refusé ; l'erreur est dans `error`).
  async function submit(): Promise<Done | null> {
    if (problem) return null;
    try {
      const ticket = { lines: shown, form, method, note, acceptLimitations: accepted };
      if (mode === "exchange") {
        const done = await createExchange(buildExchangeBody({ ...ticket, tradeIns })).unwrap();
        return { exchange: { ...done, paper: paperOf("exchange", done.reference, tradeIns.map(returnedDevice)) } };
      }
      if (phoneOrder) return { order: await createPhoneOrder(buildPhoneOrderBody(ticket, state.phone)).unwrap() };
      const done = await createSale(buildSaleBody(ticket)).unwrap();
      return { sale: { ...done, paper: paperOf("in_store", done.reference) } };
    } catch {
      return null;
    }
  }

  return {
    lines: shown,
    gifts,
    limitations,
    accepted,
    accept,
    alerts,
    total,
    toPay,
    shipping,
    estimatedFee,
    difference,
    problem,
    patchLine,
    removeLine,
    submit,
    isLoading,
    error,
  };
}

export type Ticket = ReturnType<typeof useTicket>;
