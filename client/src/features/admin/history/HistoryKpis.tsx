import type { History } from "@/features/admin/api/historyApi";
import { Cost } from "@/features/admin/costs/CostGuard";
import { netProfit } from "@/features/admin/expenses/expensesView";
import { formatPrice } from "@/lib/format";
import { averageBasket, evolution } from "./historyStats";
import { summaryWords, type HistoryView } from "./historyView";

// La clé du bénéfice de l'Historique (06/12) : un seul code débloque la tuile, la colonne de la liste et la feuille imprimée.
export const PROFIT_KEY = "history:profit";

// L'écart avec la période d'avant, en texte ET en couleur (une couleur seule ne suffit pas, WCAG). `goodWhenUp` : une
// hausse est une bonne nouvelle (ventes), sauf pour les réductions accordées.
function Delta({ value, versus, goodWhenUp = true }: { value: number | null; versus: string; goodWhenUp?: boolean }) {
  if (value === null) return <span className="text-ink-muted">Rien à comparer {versus}</span>;
  if (value === 0) return <span className="text-ink-muted">= stable {versus}</span>;
  const good = value > 0 === goodWhenUp;
  return (
    <span className={good ? "font-semibold text-blue-ink" : "font-semibold text-red"}>
      {value > 0 ? "▲ +" : "▼ "}
      {value} % <span className="font-normal text-ink-muted">{versus}</span>
    </span>
  );
}

export function Tile({ title, value, delta, note }: { title: string; value: React.ReactNode; delta: React.ReactNode; note?: React.ReactNode }) {
  return (
    <div className="card flex min-w-0 flex-col gap-1 p-3 sm:p-4">
      {/* Jamais coupés par « … » (10/12) : un montant doit se lire en entier, quitte à passer à la ligne. */}
      <h3 className="text-xs font-semibold text-ink-muted sm:text-sm">{title}</h3>
      <p className="font-display text-lg font-extrabold break-words tabular-nums sm:text-2xl">{value}</p>
      <p className="text-xs">{delta}</p>
      {note ? <p className="text-xs text-ink-muted">{note}</p> : null}
    </div>
  );
}

// Les six chiffres clés de la période, chacun comparé à la période d'avant (« vs novembre 2026 »). `previous` est
// absent tant que la période d'avant n'est pas chargée : les écarts attendent.
export default function HistoryKpis({
  totals,
  previous,
  tab,
  versus,
}: {
  totals: History["totals"];
  previous: History["totals"] | undefined;
  tab: HistoryView["type"];
  versus: string;
}) {
  const words = summaryWords(tab);
  const delta = (pick: (t: History["totals"]) => number, goodWhenUp = true) =>
    previous ? <Delta value={evolution(pick(totals), pick(previous))} versus={versus} goodWhenUp={goodWhenUp} /> : <span className="text-ink-muted">…</span>;
  const basket = (t: History["totals"]) => averageBasket(t.revenue, t.salesCount);
  return (
    <section aria-label="Chiffres clés de la période" className="grid gap-3 min-[360px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      <Tile title="Chiffre d'affaires" value={formatPrice(totals.revenue)} delta={delta((t) => t.revenue)} />
      <Tile title="Encaissé" value={formatPrice(totals.collected)} delta={delta((t) => t.collected)} />
      <Tile
        title="Bénéfice"
        value={
          <Cost label="Bénéfice" id={PROFIT_KEY}>
            {formatPrice(totals.profit)}
          </Cost>
        }
        // L'écart du bénéfice se cache avec lui : comparé au chiffre d'affaires, il dirait la marge.
        delta={
          <Cost label="Écart du bénéfice" id={PROFIT_KEY}>
            {delta((t) => t.profit)}
          </Cost>
        }
        note={
          totals.unknownCostSales > 0 ? (
            `${totals.unknownCostSales} vente${totals.unknownCostSales > 1 ? "s" : ""} sans prix d'achat, non comptée${totals.unknownCostSales > 1 ? "s" : ""}`
          ) : totals.dismantleLoss ? (
            <Cost label="Perte au démontage" id={PROFIT_KEY}>
              Après {formatPrice(totals.dismantleLoss)} de perte au démontage
            </Cost>
          ) : undefined
        }
      />
      {/* Le bénéfice net (06/12) : le bénéfice moins les charges de la période (loyer, électricité…). Seulement sous Total :
          une dépense n'a pas de canal. Les achats de marchandise n'y entrent pas (leur coût est dans le bénéfice des ventes). */}
      {tab === undefined && totals.expenses ? (
        <Tile
          title="Bénéfice net"
          value={
            <Cost label="Bénéfice net" id={PROFIT_KEY}>
              {formatPrice(netProfit(totals.profit, totals.expenses.operating))}
            </Cost>
          }
          delta={
            <Cost label="Écart du bénéfice net" id={PROFIT_KEY}>
              {delta((t) => netProfit(t.profit, t.expenses!.operating))}
            </Cost>
          }
          note={
            <Cost label="Charges de la période" id={PROFIT_KEY}>
              Après {formatPrice(totals.expenses.operating)} de charges (fixes réparties par mois)
            </Cost>
          }
        />
      ) : null}
      <Tile title={words.salesTitle} value={totals.salesCount} delta={delta((t) => t.salesCount)} />
      <Tile title="Panier moyen" value={formatPrice(basket(totals))} delta={delta(basket)} />
      <Tile
        title={totals.discount < 0 ? "Suppléments" : "Réductions accordées"}
        value={formatPrice(Math.abs(totals.discount))}
        delta={delta((t) => t.discount, false)}
      />
    </section>
  );
}
