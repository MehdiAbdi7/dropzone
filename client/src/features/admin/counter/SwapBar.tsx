"use client";

import { useId } from "react";
import { tradeInsTotal } from "@/features/admin/exchange/exchange";
import { clientReady } from "@/features/admin/sales/ticket";
import Dot from "@/features/admin/ui/Dot";
import { PAYMENT_METHOD_LABELS } from "@/config/catalog";
import { errorMessage } from "@/lib/errors";
import { formatAmount, formatPrice } from "@/lib/format";
import type { ModeState } from "./counter";
import { TicketChips, type TicketWindow } from "./TicketPanel";
import type { Ticket } from "./useTicket";

// La barre du bas d'un échange : le calcul de la différence, le client et le paiement, puis le bouton. Les deux cases d'appareils gardent
// toute la hauteur au-dessus.
export default function SwapBar({
  state,
  ticket,
  alerts,
  urgent,
  onOpen,
  onSubmit,
}: {
  state: ModeState;
  ticket: Ticket;
  alerts: string[];
  urgent: boolean;
  onOpen: (window: TicketWindow) => void;
  onSubmit: () => void;
}) {
  const problemId = useId();
  const ready = clientReady(state.form);
  return (
    <section aria-label="Ticket" className="swap-bar">
      <SwapSum state={state} ticket={ticket} />
      <div className="swap-bar-client">
        <button type="button" className="btn btn-secondary" onClick={() => onOpen("client")}>
          <Dot done={ready} />
          <span className="truncate">{ready ? `${state.form.fullName} · ${PAYMENT_METHOD_LABELS[state.method]}` : "Client et paiement"}</span>
        </button>
        <TicketChips ticket={ticket} alerts={alerts} urgent={urgent} onOpen={onOpen} />
      </div>
      <div className="swap-bar-submit">
        <button
          type="button"
          className="btn btn-primary btn-calm ticket-submit"
          disabled={ticket.isLoading || ticket.problem !== null}
          aria-describedby={problemId}
          onClick={onSubmit}
        >
          {ticket.isLoading ? "Enregistrement…" : "Valider l'échange"}
        </button>
        {ticket.error ? (
          <p role="alert" className="field-error">
            {errorMessage(ticket.error)}
          </p>
        ) : (
          <p id={problemId} className="text-xs text-ink-muted">
            {ticket.problem}
          </p>
        )}
      </div>
    </section>
  );
}

// Le calcul, ligne par ligne, comme on le dit au client : ce qu'il prend, moins sa reprise, égale ce qu'il reste à donner.
function SwapSum({ state, ticket }: { state: ModeState; ticket: Ticket }) {
  const taken = tradeInsTotal(state.tradeIns);
  const { total, difference } = ticket;
  const known = !Number.isNaN(difference);
  const tone = !known || difference === 0 ? "none" : difference < 0 ? "shop" : "client";
  const label = tone === "shop" ? "Le magasin doit rendre" : known && difference === 0 ? "Rien à payer" : "Le client doit donner";
  return (
    <dl className="swap-sum" aria-live="polite">
      <div>
        <dt>Il prend</dt>
        <dd>{Number.isNaN(total) ? "à saisir" : formatPrice(total)}</dd>
      </div>
      <div>
        <dt>Sa reprise</dt>
        <dd>{Number.isNaN(taken) ? "à saisir" : `− ${formatPrice(taken)}`}</dd>
      </div>
      <div className="swap-sum-result" data-tone={tone}>
        <dt>{label}</dt>
        <dd>
          {known ? (
            <>
              {formatAmount(Math.abs(difference))}
              <span className="ticket-unit">DA</span>
            </>
          ) : (
            "—"
          )}
        </dd>
      </div>
    </dl>
  );
}
