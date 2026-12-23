"use client";

import { useId, type SetStateAction } from "react";
import ProductImage from "@/components/ui/ProductImage";
import { AlertIcon, CartIcon, TrashIcon } from "@/components/ui/icons";
import { CONDITION_LABELS } from "@/config/catalog";
import { useIsOwner } from "@/features/admin/AdminRoleContext";
import { Cost, useCosts } from "@/features/admin/costs/CostGuard";
import { tradeInsTotal } from "@/features/admin/exchange/exchange";
import FillCost from "@/features/admin/sales/FillCost";
import { phoneOrderProblem } from "@/features/admin/sales/phoneOrder";
import { clientReady, type TicketLine, type VariantHit } from "@/features/admin/sales/ticket";
import Step from "@/features/admin/Step";
import Dot from "@/features/admin/ui/Dot";
import PaymentChoice from "@/features/admin/ui/PaymentChoice";
import QuantityStepper from "@/features/cart/QuantityStepper";
import { errorMessage } from "@/lib/errors";
import { formatAmount, formatOptions, formatPrice } from "@/lib/format";
import type { Mode, ModeState } from "./counter";
import type { Ticket } from "./useTicket";

// Un nombre vide reste vide (NaN) : le ticket le refuse au lieu de l'envoyer comme 0.
const toNumber = (text: string) => (text.trim() === "" ? Number.NaN : Number(text));

export type TicketWindow = "client" | "phone" | "gifts" | "limitations" | "alerts";

const FINAL_LABEL: Record<Mode, string> = {
  sale: "Enregistrer la vente",
  delivery: "Créer la livraison",
  pickup: "Réserver",
  exchange: "Valider l'échange",
};

// Le ticket (23/12), comme sur une vraie caisse : ce qui est vendu, à qui, comment c'est payé, et le total en grand au-dessus du
// bouton. Pour la vente, la livraison et la réservation (l'échange a sa barre du bas).
export default function TicketPanel({
  mode,
  state,
  setState,
  ticket,
  alerts,
  urgent,
  onOpen,
  onDetail,
  onSubmit,
}: {
  mode: Mode;
  state: ModeState;
  setState: (next: SetStateAction<ModeState>) => void;
  ticket: Ticket;
  alerts: string[];
  // Une alerte demande vraiment un regard (stock, prix sous l'achat), pas seulement une réduction accordée.
  urgent: boolean;
  onOpen: (window: TicketWindow) => void;
  onDetail: (hit: VariantHit) => void;
  onSubmit: () => void;
}) {
  const problemId = useId();
  const { lines } = ticket;
  const articles = lines.reduce((sum, line) => sum + line.quantity, 0);

  return (
    <div className="ticket">
      <div className="ticket-body">
        <div className="ticket-scroll">
          <div className="ticket-head">
            <h2 className="text-base">Ticket</h2>
            <p className="text-sm text-ink-muted tabular-nums">{articles === 0 ? "" : `${articles} article${articles > 1 ? "s" : ""}`}</p>
          </div>
          {lines.length === 0 ? (
            <div className="ticket-empty">
              <CartIcon size={26} />
              <p>Rien pour le moment : ouvrez le catalogue, ou scannez une étiquette.</p>
            </div>
          ) : (
            <ul>
              {lines.map((line) => (
                <Line key={line.key} line={line} ticket={ticket} onDetail={onDetail} />
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-2">
          <TicketChips ticket={ticket} alerts={alerts} urgent={urgent} onOpen={onOpen} />
          <Step label="Client" done={clientReady(state.form)} onClick={() => onOpen("client")}>
            {clientReady(state.form) ? `${state.form.fullName} · ${state.form.phone}` : "Nom et téléphone"}
          </Step>
          {mode === "sale" ? null : (
            <Step label={mode === "delivery" ? "Adresse de livraison" : "Avance"} done={phoneOrderProblem(state.phone) === null} onClick={() => onOpen("phone")}>
              {phoneOrderProblem(state.phone) ?? (mode === "delivery" ? `${state.phone.commune}, ${state.phone.wilaya}` : "Ce qu'il faut dire au client")}
            </Step>
          )}
          {/* Une commande par téléphone n'encaisse rien : pas de moyen de paiement. */}
          {mode === "sale" ? (
            <PaymentChoice
              value={state.method}
              onChange={(method) => setState((current) => ({ ...current, method }))}
            />
          ) : null}
        </div>
      </div>

      <div className="ticket-foot">
        <Total mode={mode} state={state} ticket={ticket} />
        {ticket.error ? (
          <p role="alert" className="field-error">
            {errorMessage(ticket.error)}
          </p>
        ) : (
          <p id={problemId} className="min-h-4 text-xs text-ink-muted">
            {lines.length > 0 ? ticket.problem : null}
          </p>
        )}
        <button
          type="button"
          className="btn btn-primary btn-calm ticket-submit"
          disabled={ticket.isLoading || ticket.problem !== null}
          aria-describedby={problemId}
          onClick={onSubmit}
        >
          {ticket.isLoading ? "Enregistrement…" : FINAL_LABEL[mode]}
        </button>
      </div>
    </div>
  );
}

// Ce qui demande un regard avant de valider : cadeau, limitations à accepter, alertes.
export function TicketChips({
  ticket,
  alerts,
  urgent,
  onOpen,
}: {
  ticket: Ticket;
  alerts: string[];
  urgent: boolean;
  onOpen: (window: TicketWindow) => void;
}) {
  if (ticket.gifts.length === 0 && ticket.limitations.length === 0 && alerts.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {ticket.gifts.length > 0 ? (
        <button type="button" className="chip" onClick={() => onOpen("gifts")}>
          Cadeau offert
        </button>
      ) : null}
      {ticket.limitations.length > 0 ? (
        <button type="button" className="chip" onClick={() => onOpen("limitations")}>
          <Dot done={ticket.accepted} />
          Limitations à accepter
        </button>
      ) : null}
      {alerts.length > 0 ? (
        <button type="button" className="chip" role="status" onClick={() => onOpen("alerts")}>
          {urgent ? <AlertIcon size={16} className="text-red" /> : <Dot done />}À voir ({alerts.length})
        </button>
      ) : null}
    </div>
  );
}

// Une ligne : la photo et le nom ouvrent la fiche, puis la quantité et le prix accordé, qui se changent sur place.
function Line({ line, ticket, onDetail }: { line: TicketLine; ticket: Ticket; onDetail: (hit: VariantHit) => void }) {
  const { Couleur: color, ...options } = line.options;
  return (
    <li className="ticket-line flex-wrap">
      <button type="button" className="ticket-main" aria-label={`Fiche de ${line.name}`} onClick={() => onDetail(line.hit)}>
        <span className="ticket-photo">
          <ProductImage offline src={line.hit.image} alt="" sizes="56px" className="p-1" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{line.name}</span>
          <span className="block truncate text-xs text-ink-muted">{[color, formatOptions(options), CONDITION_LABELS[line.condition]].filter(Boolean).join(" · ")}</span>
        </span>
      </button>
      <button type="button" className="row-icon row-icon-danger" aria-label={`Retirer ${line.name}`} title="Retirer" onClick={() => ticket.removeLine(line.key)}>
        <TrashIcon size={18} />
      </button>
      <LineEdit line={line} ticket={ticket} />
    </li>
  );
}

// La quantité, le prix accordé et ce que l'appareil a coûté : dans le ticket, et sur la case d'un échange.
export function LineEdit({ line, ticket }: { line: TicketLine; ticket: Ticket }) {
  const owner = useIsOwner();
  const { isVisible } = useCosts();
  const costKey = `ticket:${line.key}`;
  const negotiated = !Number.isNaN(line.unitPrice) && line.unitPrice !== line.listPrice;
  return (
    <>
      <div className="ticket-edit">
        {line.maxQuantity > 1 ? (
          <QuantityStepper value={line.quantity} max={line.maxQuantity} label={`Quantité de ${line.name}`} onChange={(quantity) => ticket.patchLine(line.key, { quantity })} />
        ) : (
          <span className="text-xs text-ink-muted">Dernier en stock</span>
        )}
        <label className="ticket-price">
          <span className="sr-only">Prix accordé de {line.name} (DA)</span>
          <input
            inputMode="numeric"
            value={Number.isNaN(line.unitPrice) ? "" : formatAmount(line.unitPrice)}
            onChange={(event) => ticket.patchLine(line.key, { unitPrice: toNumber(event.target.value.replace(/\D/g, "")) })}
          />
          <span aria-hidden="true">DA</span>
        </label>
      </div>
      {negotiated || (owner && line.hit.purchasePrice !== null) ? (
        <p className="ticket-note">
          {negotiated ? <span>Prix affiché : {formatPrice(line.listPrice)}</span> : null}
          {/* La limite de la négociation : ce que l'appareil a coûté au magasin, derrière le code. */}
          {owner && line.hit.purchasePrice !== null ? (
            <span>
              Achat : <Cost id={costKey}>{formatPrice(line.hit.purchasePrice)}</Cost>
              {line.hit.purchasePrice === undefined && isVisible(costKey) ? (
                <FillCost reference={line.hit.reference} onCost={(purchasePrice) => ticket.patchLine(line.key, { hit: { ...line.hit, purchasePrice } })} />
              ) : null}
            </span>
          ) : null}
        </p>
      ) : null}
    </>
  );
}

// Le chiffre que le vendeur lit au client. En échange, c'est la différence, dite dans le bon sens.
export function Total({ mode, state, ticket }: { mode: Mode; state: ModeState; ticket: Ticket }) {
  const exchange = mode === "exchange";
  const taken = exchange ? tradeInsTotal(state.tradeIns) : Number.NaN;
  const amount = exchange ? Math.abs(ticket.difference) : ticket.toPay;
  const label = !exchange ? (mode === "sale" ? "Total à payer" : "Total") : ticket.difference < 0 ? "Le magasin rend" : "Le client paie";
  const detail = exchange
    ? `Pris ${Number.isNaN(ticket.total) ? "…" : formatPrice(ticket.total)}, repris ${Number.isNaN(taken) ? "…" : formatPrice(taken)}`
    : ticket.shipping !== null
      ? `Livraison ${formatPrice(ticket.shipping)} comprise`
      : "";
  return (
    <p className="ticket-total" aria-live="polite">
      <span className="min-w-0">
        <span className="block font-semibold">{label}</span>
        {detail ? <span className="ticket-detail">{detail}</span> : null}
      </span>
      {Number.isNaN(amount) ? (
        <span className="font-semibold text-ink-muted">À calculer</span>
      ) : (
        <strong>
          {formatAmount(amount)}
          <span className="ticket-unit">DA</span>
        </strong>
      )}
    </p>
  );
}
