"use client";

import { Suspense, useState } from "react";
import { useHistoryQuery } from "@/features/admin/api/historyApi";
import { useStatisticsQuery } from "@/features/admin/api/statisticsApi";
import { useCosts } from "@/features/admin/costs/CostGuard";
import { PROFIT_KEY } from "@/features/admin/history/HistoryKpis";
import OrderWindow from "@/features/admin/orders/OrderWindow";
import { useOrderWindow } from "@/features/admin/orders/useOrderWindow";
import Board, { figures } from "@/features/admin/statistics/Board";
import { PERIODS, previousRange, statRange, type StatPeriod } from "@/features/admin/statistics/statisticsView";
import { algiersDate } from "@/lib/algiersTime";
import { errorMessage } from "@/lib/errors";

export default function StatisticsPage() {
  return (
    <Suspense>
      <Statistics />
    </Suspense>
  );
}

// La page Statistiques (16/12, demande du patron) : l'activité de la période, les meilleures ventes et chaque vente avec
// son client. Elle marche sur les seules ventes ; le bénéfice ne s'affiche que si on le demande, et le bouton n'existe
// pas quand aucun article vendu n'a de prix d'achat. Réservée à l'admin.
function Statistics() {
  const [today] = useState(() => algiersDate(new Date()));
  const [period, setPeriod] = useState<StatPeriod>("month");
  const [custom, setCustom] = useState({ from: today, to: today });
  const range = statRange(period, today, custom);
  const statistics = useStatisticsQuery(range);
  // Les montants par activité et les commandes : les mêmes calculs que l'Historique, liste complète.
  const history = useHistoryQuery({ ...range, full: "true" });
  // La période d'avant, pour les évolutions.
  const before = previousRange(period, range);
  const previousStatistics = useStatisticsQuery(before);
  const previousHistory = useHistoryQuery(before);
  const { isVisible, reveal } = useCosts();
  const [wantsProfit, setWantsProfit] = useState(false);
  const orderWindow = useOrderWindow();

  const lines = statistics.currentData?.lines ?? [];
  const hasCosts = lines.some((line) => line.units > line.unknownCostUnits);
  const showProfit = wantsProfit && isVisible(PROFIT_KEY);
  const error = statistics.error ?? history.error;

  return (
    <div className="stats space-y-6">
      <h1>Statistiques</h1>
      <div className="card flex flex-wrap items-center gap-3 p-3">
        <div role="group" aria-label="Période" className="segmented max-w-full overflow-x-auto">
          {PERIODS.map((item) => (
            <button key={item.key} type="button" aria-pressed={period === item.key} onClick={() => setPeriod(item.key)}>
              {item.label}
            </button>
          ))}
        </div>
        {period === "custom" ? (
          <div className="flex flex-wrap items-center gap-2">
            {(["from", "to"] as const).map((side) => (
              <label key={side} className="flex items-center gap-2 text-sm">
                {side === "from" ? "Du" : "Au"}
                <input
                  type="date"
                  className="input w-auto"
                  value={custom[side]}
                  max={today}
                  onChange={(event) => event.target.value && setCustom({ ...custom, [side]: event.target.value })}
                />
              </label>
            ))}
          </div>
        ) : null}
        {hasCosts ? (
          <button
            type="button"
            className="btn btn-secondary btn-small ml-auto"
            onClick={() => {
              setWantsProfit(!showProfit);
              if (!showProfit && !isVisible(PROFIT_KEY)) reveal(PROFIT_KEY);
            }}
          >
            {showProfit ? "Cacher le bénéfice" : "Afficher le bénéfice"}
          </button>
        ) : null}
      </div>

      {error ? <p className="card p-4 text-red-600">{errorMessage(error)}</p> : null}

      {statistics.currentData && history.currentData ? (
        <Board
          history={history.currentData}
          statistics={statistics.currentData}
          previous={
            previousHistory.currentData && previousStatistics.currentData
              ? figures(previousHistory.currentData, previousStatistics.currentData)
              : undefined
          }
          range={range}
          showProfit={showProfit}
          onOpen={orderWindow.open}
        />
      ) : error ? null : (
        <p className="text-ink-muted">Chargement…</p>
      )}

      <OrderWindow id={orderWindow.id} onClose={orderWindow.close} />
    </div>
  );
}
