"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { formatPrice } from "@/lib/format";
import { keptSearches } from "@/lib/offline/catalog";
import { matchesText } from "@/lib/offline/catalogKeys";
import { EMPTY_STATE, getState, subscribe } from "@/lib/offline/flush";
import { describeOp, inScope, knownItems, type KnownItem, type PendingScope } from "@/lib/offline/pending";

const NOTHING_KNOWN = new Map<string, KnownItem>();
const when = (iso: string) => new Date(iso).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

// Ce qui a été enregistré sans réseau et n'est pas encore parti (09/12) : sur chaque page, les siens ; dans la fenêtre du
// compteur de la barre du haut, tout. Sans cette liste, une vente faite hors ligne disparaissait de l'écran jusqu'à son
// envoi. Une fois envoyée, elle sort d'ici et se retrouve dans les listes normales et l'Historique.
export default function PendingList({ scope, q = "" }: { scope: PendingScope; q?: string }) {
  const { queued } = useSyncExternalStore(subscribe, getState, () => EMPTY_STATE);
  const shown = queued.filter(({ op }) => inScope(op, scope) && matchesText(q, [String(op.reference), String(op.body.fullName ?? ""), String(op.body.phone ?? "")]));
  const [known, setKnown] = useState(NOTHING_KNOWN);

  useEffect(() => {
    if (shown.length === 0) return;
    let alive = true;
    keptSearches()
      .then((kept) => {
        if (alive) setKnown(knownItems(kept.map((entry) => entry.body)));
      })
      .catch((error) => console.warn("[hors ligne] noms des articles illisibles :", error));
    return () => {
      alive = false;
    };
  }, [shown.length]);

  if (shown.length === 0) return scope === "all" ? <p className="text-ink-muted">Plus rien en attente.</p> : null;

  return (
    <section aria-label="En attente d'envoi" className="space-y-2">
      <h2 className="text-sm font-semibold">En attente d&apos;envoi ({shown.length})</h2>
      <p className="text-xs text-ink-muted">Gardées sur ce téléphone, elles partent toutes seules dès que le réseau revient.</p>
      {/* Une ligne par enregistrement, le détail au toucher : sur une page, la liste ne repousse pas le formulaire. */}
      <ul className={`space-y-2 ${scope === "all" ? "" : "max-h-56 overflow-y-auto"}`}>
        {shown.map(({ op, mine }) => {
          const summary = describeOp(op, known);
          return (
            <li key={op.clientId} className="card text-sm">
              <details>
                <summary className="flex cursor-pointer flex-wrap items-baseline gap-x-3 p-3">
                  <span className="font-display font-bold tabular-nums">{op.reference}</span>
                  <span className="min-w-0 flex-1 truncate">{summary.client}</span>
                  {summary.total ? <span className="tabular-nums">{formatPrice(summary.total.amount)}</span> : null}
                </summary>
                <div className="space-y-1 border-t border-line p-3">
                  <p className="text-xs text-ink-muted">
                    {summary.title} · {when(op.soldAt)}
                  </p>
                  <ul>
                    {summary.items.map((item, index) => (
                      <li key={index} className="flex justify-between gap-3">
                        <span className="min-w-0">{item.label}</span>
                        {item.amount !== null ? <span className="shrink-0 tabular-nums">{formatPrice(item.amount)}</span> : null}
                      </li>
                    ))}
                  </ul>
                  {summary.total ? (
                    <p className="text-xs text-ink-muted">{summary.total.label} à confirmer par le serveur à l&apos;envoi.</p>
                  ) : null}
                </div>
              </details>
              {!mine ? <p className="px-3 pb-2 text-xs text-red">Faite avec un autre compte : elle partira quand il se reconnectera.</p> : null}
              {op.problem ? <p className="px-3 pb-2 text-xs text-red">Refusée par le serveur : {op.problem}</p> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
