import { PAYMENT_METHOD_LABELS, STATUS_LABELS } from "@/config/catalog";
import type { History, HistoryOrder } from "@/features/admin/api/historyApi";
import { dailyLabel } from "@/features/admin/orders/orderLabels";
import { repairNumber } from "@/features/admin/repairs/repairsView";
import { formatDate, formatPrice } from "@/lib/format";
import type { PaymentMethod } from "@/types/api";
import { CHANNEL_LABELS, CHANNEL_ORDER } from "./HistoryChannels";
import { dayText, discountText, methodsText, profitText, TYPE_SHORT } from "./HistoryOrders";
import { averageBasket, evolution } from "./historyStats";
import { summaryWords, type HistoryView } from "./historyView";

// Ce que le patron peut choisir d'imprimer (06/12).
export type PrintSection = "summary" | "orders" | "days" | "changes";
export const PRINT_SECTIONS: { key: PrintSection; label: string }[] = [
  { key: "summary", label: "Bilan (chiffres, canaux, moyens de paiement)" },
  { key: "orders", label: "Liste des commandes" },
  { key: "days", label: "Jour par jour (caisses)" },
  { key: "changes", label: "Modifications et suppressions" },
];

const METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];
const evolutionText = (current: number, previous: number | undefined) => {
  if (previous === undefined) return "";
  const value = evolution(current, previous);
  return value === null ? "—" : `${value > 0 ? "+" : ""}${value} %`;
};

// Les styles du papier : noir sur blanc, quel que soit le thème de l'écran (comme la facture).
const th = "border-b border-neutral-500 bg-neutral-100 px-1.5 py-1 text-left text-[9px] font-bold uppercase";
const td = "border-b border-neutral-200 px-1.5 py-1 align-top";
const num = "whitespace-nowrap text-right tabular-nums";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h2 className="border-b-2 border-black pb-0.5 text-[13px] font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

// La feuille A4 de l'Historique, posée dans `PrintCopy` : seule visible à l'impression. Elle suit la période, le canal et
// les filtres de l'écran, et contient TOUTES les commandes (la liste complète est demandée à l'API avant d'imprimer).
// Le bénéfice n'y figure que si le code a été saisi (`showProfit`) : sinon la colonne n'existe pas, et la feuille le dit.
export default function HistoryPrintSheet({
  sections,
  title,
  subtitle,
  filters,
  data,
  previous,
  versus,
  tab,
  orders,
  showProfit,
}: {
  sections: PrintSection[];
  title: string;
  subtitle: string;
  filters: string | null;
  data: History;
  previous: History["totals"] | undefined;
  versus: string;
  tab: HistoryView["type"];
  orders: HistoryOrder[];
  showProfit: boolean;
}) {
  const has = (section: PrintSection) => sections.includes(section);
  const totals = data.totals;
  const words = summaryWords(tab);
  const repairTab = tab === "repair";
  const sum = (pick: (order: HistoryOrder) => number) => orders.reduce((total, order) => total + pick(order), 0);
  const knownProfit = orders.every((order) => order.saleDate === null || order.profit !== null);
  const kpis: { label: string; value: string; pick: (t: History["totals"]) => number; money: boolean }[] = [
    { label: "Chiffre d'affaires", value: formatPrice(totals.revenue), pick: (t) => t.revenue, money: true },
    { label: "Encaissé", value: formatPrice(totals.collected), pick: (t) => t.collected, money: true },
    ...(showProfit ? [{ label: "Bénéfice", value: formatPrice(totals.profit), pick: (t: History["totals"]) => t.profit, money: true }] : []),
    { label: words.salesTitle, value: String(totals.salesCount), pick: (t) => t.salesCount, money: false },
    { label: "Panier moyen", value: formatPrice(averageBasket(totals.revenue, totals.salesCount)), pick: (t) => averageBasket(t.revenue, t.salesCount), money: true },
    { label: "Réductions accordées", value: formatPrice(totals.discount), pick: (t) => t.discount, money: true },
  ];

  return (
    <article className="history-sheet space-y-4 bg-white text-[10px] leading-snug text-black">
      <header className="flex items-end justify-between gap-4 border-b-2 border-black pb-2">
        <div>
          <p className="text-[18px] font-extrabold tracking-wide">DropZone</p>
          <h1 className="text-[14px] font-bold">{title}</h1>
          <p>{subtitle}</p>
          {filters ? <p className="text-neutral-700">Filtres : {filters}</p> : null}
        </div>
        <p className="text-right text-neutral-700">Imprimé le {formatDate(new Date().toISOString())}</p>
      </header>

      {!showProfit ? <p className="text-neutral-700">Bénéfice non imprimé : le code des prix d&apos;achat n&apos;a pas été saisi.</p> : null}

      {has("summary") ? (
        <Section title="Bilan">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={th}>Indicateur</th>
                <th className={`${th} ${num}`}>Période</th>
                <th className={`${th} ${num}`}>{versus.replace(/^vs /, "Écart vs ")}</th>
              </tr>
            </thead>
            <tbody>
              {kpis.map((kpi) => (
                <tr key={kpi.label}>
                  <td className={td}>{kpi.label}</td>
                  <td className={`${td} ${num} font-bold`}>{kpi.value}</td>
                  <td className={`${td} ${num}`}>{evolutionText(kpi.pick(totals), previous && kpi.pick(previous))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {showProfit && totals.unknownCostSales > 0 ? (
            <p className="text-neutral-700">{totals.unknownCostSales} vente(s) sans prix d&apos;achat ne sont pas comptées dans le bénéfice.</p>
          ) : null}

          <div className="grid grid-cols-2 gap-4 pt-1">
            {tab === undefined ? (
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className={th}>Canal</th>
                    <th className={`${th} ${num}`}>Ventes</th>
                    <th className={`${th} ${num}`}>Encaissé</th>
                    {showProfit ? <th className={`${th} ${num}`}>Bénéfice</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {CHANNEL_ORDER.map((type) => (
                    <tr key={type}>
                      <td className={td}>{CHANNEL_LABELS[type]}</td>
                      <td className={`${td} ${num}`}>{data.channels[type].salesCount}</td>
                      <td className={`${td} ${num}`}>{formatPrice(data.channels[type].collected)}</td>
                      {showProfit ? <td className={`${td} ${num}`}>{formatPrice(data.channels[type].profit)}</td> : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : null}
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={th}>Moyen de paiement</th>
                  <th className={`${th} ${num}`}>Encaissé</th>
                </tr>
              </thead>
              <tbody>
                {METHODS.filter((method) => totals.byMethod[method] !== 0).map((method) => (
                  <tr key={method}>
                    <td className={td}>{PAYMENT_METHOD_LABELS[method]}</td>
                    <td className={`${td} ${num}`}>{formatPrice(totals.byMethod[method])}</td>
                  </tr>
                ))}
                <tr>
                  <td className={`${td} font-bold`}>Total</td>
                  <td className={`${td} ${num} font-bold`}>{formatPrice(totals.collected)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Section>
      ) : null}

      {has("orders") && repairTab ? (
        <Section title={`Réparations rendues (${data.repairs.length})`}>
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={th}>N°</th>
                <th className={th}>Rendue le</th>
                <th className={th}>Appareil · client</th>
                <th className={`${th} ${num}`}>Payé</th>
                {showProfit ? <th className={`${th} ${num}`}>Bénéfice</th> : null}
              </tr>
            </thead>
            <tbody>
              {data.repairs.map((repair) => (
                <tr key={repair.id}>
                  <td className={td}>{repairNumber(repair.number)}</td>
                  <td className={td}>{dayText(repair.returnedOn)}</td>
                  <td className={td}>
                    {repair.deviceName} · {repair.fullName}
                  </td>
                  <td className={`${td} ${num}`}>{formatPrice(repair.paidAmount)}</td>
                  {showProfit ? <td className={`${td} ${num}`}>{formatPrice(repair.profit)}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      ) : null}

      {has("orders") && !repairTab ? (
        <Section title={`Commandes (${orders.length})`}>
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={th}>N°</th>
                <th className={th}>Client</th>
                <th className={th}>Canal</th>
                <th className={th}>Statut</th>
                <th className={th}>Paiement</th>
                <th className={`${th} ${num}`}>Total</th>
                <th className={`${th} ${num}`}>Payé</th>
                {showProfit ? <th className={`${th} ${num}`}>Bénéfice</th> : null}
                <th className={`${th} ${num}`}>Réduction</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td className={`${td} whitespace-nowrap`}>
                    {dailyLabel(order.dailyNumber, order.businessDate)}
                    <br />
                    <span className="text-neutral-600">suivi {order.number}</span>
                  </td>
                  <td className={td}>
                    {order.fullName}
                    <br />
                    <span className="text-neutral-600">{order.phone}</span>
                  </td>
                  <td className={td}>{TYPE_SHORT[order.type]}</td>
                  <td className={td}>{STATUS_LABELS[order.status]}</td>
                  <td className={td}>{methodsText(order)}</td>
                  <td className={`${td} ${num}`}>{formatPrice(order.total)}</td>
                  <td className={`${td} ${num}`}>{formatPrice(order.paid)}</td>
                  {showProfit ? <td className={`${td} ${num}`}>{profitText(order)}</td> : null}
                  <td className={`${td} ${num}`}>{discountText(order.discount)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-bold">
                <td className={td} colSpan={5}>
                  Total
                </td>
                <td className={`${td} ${num}`}>{formatPrice(sum((order) => order.total))}</td>
                <td className={`${td} ${num}`}>{formatPrice(sum((order) => order.paid))}</td>
                {showProfit ? (
                  // Une commande au bénéfice inconnu rendrait la somme fausse : on écrit alors « incomplet ».
                  <td className={`${td} ${num}`}>{knownProfit ? formatPrice(sum((order) => order.profit ?? 0)) : "incomplet"}</td>
                ) : null}
                <td className={`${td} ${num}`}>{discountText(sum((order) => order.discount))}</td>
              </tr>
            </tfoot>
          </table>
          {orders.length === 0 ? <p>Aucune commande ne correspond.</p> : null}
        </Section>
      ) : null}

      {has("days") ? (
        <Section title={tab === "delivery" ? "Argent arrivé, jour par jour" : "Jour par jour"}>
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={th}>Jour</th>
                <th className={`${th} ${num}`}>Encaissé</th>
                {tab === "delivery" ? null : (
                  <>
                    <th className={`${th} ${num}`}>Fond</th>
                    <th className={`${th} ${num}`}>Compté</th>
                    <th className={`${th} ${num}`}>Écart</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {data.days.map((day) => (
                <tr key={day.date}>
                  <td className={td}>{dayText(day.date)}</td>
                  <td className={`${td} ${num}`}>{formatPrice(day.collected)}</td>
                  {tab === "delivery" ? null : (
                    <>
                      <td className={`${td} ${num}`}>{day.cashDay ? formatPrice(day.cashDay.openingFloat) : "—"}</td>
                      <td className={`${td} ${num}`}>
                        {day.cashDay ? (day.cashDay.countedCash !== null ? formatPrice(day.cashDay.countedCash) : "pas fermée") : "—"}
                      </td>
                      <td className={`${td} ${num}`}>
                        {day.cashDay?.gap == null ? "—" : day.cashDay.gap === 0 ? "aucun" : `${day.cashDay.gap > 0 ? "+" : ""}${formatPrice(day.cashDay.gap)}`}
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {data.days.length === 0 ? <p>Aucun mouvement sur cette période.</p> : null}
        </Section>
      ) : null}

      {has("changes") ? (
        <Section title="Modifications et suppressions">
          {data.changes.length === 0 ? (
            <p>Aucune modification sur cette période.</p>
          ) : (
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={th}>Quand</th>
                  <th className={th}>Qui</th>
                  <th className={th}>Quoi</th>
                </tr>
              </thead>
              <tbody>
                {data.changes.map((change) => (
                  <tr key={change.id}>
                    <td className={`${td} whitespace-nowrap`}>{formatDate(change.createdAt)}</td>
                    <td className={td}>{change.userName ?? "—"}</td>
                    <td className={td}>
                      <strong>{change.kind === "deleted" ? "Supprimée" : "Modifiée"}</strong>{" "}
                      {change.repairNumber !== null ? `réparation R-${change.repairNumber}` : `commande suivi ${change.orderNumber}`} : {change.summary}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>
      ) : null}
    </article>
  );
}
