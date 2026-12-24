"use client";

import ConditionBadge from "@/features/admin/ui/ConditionBadge";
import { useState } from "react";
import { PlusIcon, SearchIcon } from "@/components/ui/icons";
import type { CardActions } from "@/features/admin/sales/VariantPicker";
import type { TicketLine, VariantHit } from "@/features/admin/sales/ticket";
import { formatOptions } from "@/lib/format";
import CatalogueDialog from "./CatalogueDialog";
import PhoneTile from "./PhoneTile";
import { LineEdit } from "./TicketPanel";
import type { Ticket } from "./useTicket";

// La colonne « Le magasin propose » d'un échange : les appareils que le client prend, choisis dans le parcours de la boutique.
export default function OfferedSlots({
  lines,
  ticket,
  message,
  failed,
  onDetail,
  ...actions
}: CardActions & {
  lines: TicketLine[];
  ticket: Ticket;
  // Ce que le dernier scan de la douchette a donné.
  message: string;
  failed: boolean;
  onDetail: (hit: VariantHit) => void;
}) {
  const [open, setOpen] = useState(false);
  const several = lines.length > 1;

  return (
    <>
    <section aria-label="Ce que le magasin propose" className="swap-side neon-deco">
      <div className="swap-head">
        <h2 className="text-base">Ce que le magasin propose{several ? ` (${lines.length})` : ""}</h2>
        {lines.length > 0 ? (
          <button type="button" className="btn btn-secondary btn-small" onClick={() => setOpen(true)}>
            <PlusIcon size={16} />
            Article
          </button>
        ) : null}
      </div>
      <p role="status" className={message ? "till-note" : "sr-only"} data-active={message !== ""} data-failed={failed}>
        {message}
      </p>
      <div className="swap-list">
        {lines.length === 0 ? (
          <PhoneTile
            label="Produit proposé"
            image={null}
            empty="scan"
            actions={
              <>
                {/* L'allure d'un champ, mais un bouton : un vrai champ prendrait les frappes de la douchette. */}
                <button type="button" className="swap-search" onClick={() => setOpen(true)}>
                  <SearchIcon className="size-5 shrink-0" />
                  Scanner ou chercher un article
                </button>
                <p className="w-full text-sm text-ink-muted">La douchette ajoute l&apos;article toute seule.</p>
                <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
                  Choisir un produit
                </button>
              </>
            }
          />
        ) : (
          lines.map((line) => (
            <PhoneTile
              key={line.key}
              row={several}
              label={line.name}
              image={line.hit.image}
              name={line.name}
              subtitle={
                <span className="flex flex-wrap items-center justify-center gap-1.5">
                  <ConditionBadge condition={line.condition} />
                  {formatOptions(line.options)}
                </span>
              }
              actions={
                <>
                  <button type="button" className="btn btn-secondary btn-small" onClick={() => onDetail(line.hit)}>
                    Détails
                  </button>
                  <button type="button" className="btn btn-secondary btn-small" onClick={() => ticket.removeLine(line.key)}>
                    Retirer
                  </button>
                </>
              }
            >
              <LineEdit line={line} ticket={ticket} />
            </PhoneTile>
          ))
        )}
      </div>
    </section>
    <CatalogueDialog open={open} onClose={() => setOpen(false)} message={message} {...actions} />
    </>
  );
}
