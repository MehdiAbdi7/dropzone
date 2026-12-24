"use client";

import { useState, type SetStateAction } from "react";
import NameFields from "@/components/ui/NameFields";
import { useLazySearchVariantsQuery } from "@/features/admin/api/salesApi";
import { useCosts } from "@/features/admin/costs/CostGuard";
import EditDialog from "@/features/admin/products/EditDialog";
import PhoneOrderForm from "@/features/admin/sales/PhoneOrderForm";
import {
  addToTicket,
  belowPurchasePrice,
  pickedMessage,
  reductionText,
  removeFromTicket,
  ticketQuantities,
  type TicketLine,
  type VariantHit,
} from "@/features/admin/sales/ticket";
import PaymentChoice from "@/features/admin/ui/PaymentChoice";
import VariantDetailDialog from "@/features/admin/sales/VariantDetailDialog";
import CatalogueBlock from "./CatalogueBlock";
import OfferedSlots from "./OfferedSlots";
import SwapBar from "./SwapBar";
import TradeInSlots from "./TradeInSlots";
import type { Mode, ModeState } from "./counter";
import TicketPanel, { type TicketWindow } from "./TicketPanel";
import { useScan } from "./useScan";
import { useTicket, type Done } from "./useTicket";

// Un mode du comptoir (refait le 23/12) : le bloc qui ouvre le catalogue, et le ticket qui se remplit ; côte à côte sur
// ordinateur, l'un sous l'autre ailleurs. Les longues saisies (client, adresse, fiche de reprise) restent dans des fenêtres.
export default function ModePanel({
  mode,
  state,
  setState,
  onDone,
}: {
  mode: Mode;
  state: ModeState;
  setState: (next: SetStateAction<ModeState>) => void;
  onDone: (done: Done) => void;
}) {
  const ticket = useTicket(mode, state, setState);
  const { isVisible } = useCosts();
  const [open, setOpen] = useState<TicketWindow | null>(null);
  const close = () => setOpen(null);
  const [detail, setDetail] = useState<VariantHit | null>(null);
  // Ce que le dernier scan a donné : un article ajouté (son message suit le ticket, même après deux scans de suite), ou un
  // problème, en rouge.
  const [scan, setScan] = useState<{ reference: string; name: string } | { problem: string } | { waiting: true } | null>(null);
  const { lines } = ticket;
  // Le dernier produit ajouté : c'est lui qu'on voit sur le socle. Retiré du ticket, ou page rouverte : la dernière ligne.
  const [last, setLast] = useState<string | null>(null);
  const shown = lines.find((line) => line.reference === last) ?? lines.at(-1);

  const setLines = (change: (lines: TicketLine[]) => TicketLine[]) => setState((current) => ({ ...current, lines: change(current.lines) }));
  function pick(hit: VariantHit) {
    setScan(null);
    setLast(hit.reference);
    setLines((current) => addToTicket(current, hit));
  }

  // La douchette ajoute l'article dont la référence (l'étiquette du magasin, « SMART0893 ») ou l'IMEI / numéro de série est exactement
  // le code lu, sans rien ouvrir.
  const [searchByCode] = useLazySearchVariantsQuery();
  useScan(async (codes) => {
    setScan({ waiting: true });
    let unreachable = false;
    for (const code of codes) {
      const found = await searchByCode({ q: code, limit: 5 }, true)
        .unwrap()
        .catch((error) => {
          console.warn("[douchette] recherche impossible :", error);
          unreachable = true;
          return null;
        });
      const wanted = code.toUpperCase();
      const hit = found?.hits.find((item) => [item.reference, item.serialNumber].some((own) => own?.toUpperCase() === wanted));
      if (!hit) continue;
      pick(hit);
      setScan({ reference: hit.reference, name: hit.productName });
      return;
    }
    setScan({
      problem: unreachable
        ? `Code ${codes[0]} : la recherche ne répond pas. Vérifiez la connexion, puis scannez à nouveau.`
        : `Code ${codes[0]} : aucun article en stock avec cette référence ou cet IMEI.`,
    });
  });
  const scanned = !scan
    ? ""
    : "waiting" in scan
      ? "Recherche de l'article…"
      : "problem" in scan
        ? scan.problem
        : pickedMessage(scan.name, scan.reference, ticketQuantities(lines));
  const scanFailed = scan !== null && "problem" in scan;

  const below = lines.filter((line) => isVisible(`ticket:${line.key}`) && belowPurchasePrice(line.unitPrice, line.hit.purchasePrice));
  const reductions = lines.flatMap((line) => {
    const text = reductionText(line);
    return text ? [`${line.name} : ${text}`] : [];
  });
  const alerts = [...ticket.alerts, ...below.map((line) => `« ${line.name} » : sous le prix d'achat.`), ...reductions.map((text) => `Réduction, ${text}`)];

  const urgent = ticket.alerts.length > 0 || below.length > 0;
  const catalogue = {
    onPick: pick,
    onRemove: (hit: VariantHit) => setLines((current) => removeFromTicket(current, hit.reference)),
    quantities: ticketQuantities(lines),
  };

  async function submit() {
    const done = await ticket.submit();
    if (done) onDone(done);
  }

  return (
    <div className={mode === "exchange" ? "till till-swap" : "till"}>
      {mode === "exchange" ? (
        <>
          <OfferedSlots lines={lines} ticket={ticket} message={scanned} failed={scanFailed} onDetail={setDetail} {...catalogue} />
          <TradeInSlots drafts={state.tradeIns} onChange={(tradeIns) => setState((current) => ({ ...current, tradeIns }))} />
        </>
      ) : (
        <CatalogueBlock shown={shown} message={scanned} failed={scanFailed} {...catalogue} />
      )}
      {mode === "exchange" ? (
        <SwapBar state={state} ticket={ticket} alerts={alerts} urgent={urgent} onOpen={setOpen} onSubmit={submit} />
      ) : (
        <section aria-label="Ticket" className="till-ticket">
          <TicketPanel
            mode={mode}
            state={state}
            ticket={ticket}
            alerts={alerts}
            urgent={urgent}
            onOpen={setOpen}
            onDetail={setDetail}
            onSubmit={submit}
          />
        </section>
      )}

      <VariantDetailDialog hit={detail} onClose={() => setDetail(null)} />

      <EditDialog done="Terminé" open={open === "client"} title={mode === "exchange" || mode === "sale" ? "Client et paiement" : "Client"} size="sm" onClose={close}>
        <div className="grid gap-3">
          <NameFields value={state.form.fullName} onChange={(fullName) => setState((current) => ({ ...current, form: { ...current.form, fullName } }))} />
          <label className="block text-sm font-semibold">
            <span className="label">Téléphone du client</span>
            <input
              className="input"
              inputMode="tel"
              autoComplete="off"
              value={state.form.phone}
              onChange={(event) => setState((current) => ({ ...current, form: { ...current.form, phone: event.target.value } }))}
            />
          </label>
          <label className="block text-sm font-semibold">
            <span className="label">Remarque (facultatif)</span>
            <input className="input" value={state.note} onChange={(event) => setState((current) => ({ ...current, note: event.target.value }))} />
          </label>
          {/* Vente et échange : le paiement se choisit avec le client. */}
          {mode === "exchange" || mode === "sale" ? (
            <PaymentChoice
              label={mode === "sale" ? "Moyen de paiement" : "Moyen de paiement de la différence"}
              value={state.method}
              onChange={(method) => setState((current) => ({ ...current, method }))}
            />
          ) : null}
        </div>
      </EditDialog>

      {mode === "delivery" || mode === "pickup" ? (
        <EditDialog done="Terminé" open={open === "phone"} title={mode === "delivery" ? "Adresse de livraison" : "Avance"} size="sm" onClose={close}>
          <PhoneOrderForm
            draft={state.phone}
            estimatedFee={ticket.estimatedFee}
            onChange={(changes) => setState((current) => ({ ...current, phone: { ...current.phone, ...changes } }))}
          />
        </EditDialog>
      ) : null}

      <EditDialog open={open === "gifts"} title="Cadeau offert" size="sm" onClose={close}>
        <p>
          Offert avec cette occasion : {ticket.gifts.map((gift) => `${gift.quantity} × ${gift.name}`).join(", ")}. Le stock du cadeau
          baisse aussi.
        </p>
      </EditDialog>
      <EditDialog done="Terminé" open={open === "limitations"} title="Limitations des reconditionnés" size="sm" onClose={close}>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {ticket.limitations.map((item) => (
            <li key={item.reference}>
              {item.name} : {item.limitations.join(", ")}
            </li>
          ))}
        </ul>
        <label className="flex items-start gap-2 text-sm font-semibold">
          <input type="checkbox" className="mt-1 size-5" checked={ticket.accepted} onChange={(event) => ticket.accept(event.target.checked)} />
          <span>
            {mode === "delivery" || mode === "pickup"
              ? "Le client a été informé de ces limitations par téléphone et les accepte."
              : "Le client a pris connaissance de ces limitations et les accepte."}
          </span>
        </label>
      </EditDialog>
      <EditDialog open={open === "alerts"} title="À voir" size="sm" onClose={close}>
        <ul className="list-disc space-y-2 pl-5 text-sm font-semibold">
          {alerts.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      </EditDialog>
    </div>
  );
}
