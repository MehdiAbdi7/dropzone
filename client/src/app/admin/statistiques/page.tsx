"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { flushSync } from "react-dom";
import { PAYMENT_METHOD_LABELS, STATUS_LABELS } from "@/config/catalog";
import PrintCopy from "@/components/ui/PrintCopy";
import { useHistoryQuery, type HistoryChannelType } from "@/features/admin/api/historyApi";
import { useStatisticsQuery } from "@/features/admin/api/statisticsApi";
import { useCosts } from "@/features/admin/costs/CostGuard";
import HistoryChanges from "@/features/admin/history/HistoryChanges";
import { CHANNEL_LABELS, CHANNEL_ORDER } from "@/features/admin/history/HistoryChannels";
import HistoryDays from "@/features/admin/history/HistoryDays";
import { PROFIT_KEY } from "@/features/admin/history/HistoryKpis";
import HistoryOrdersPanel, { FIRST_LIST, type ListView } from "@/features/admin/history/HistoryOrdersPanel";
import HistoryPrintDialog from "@/features/admin/history/HistoryPrintDialog";
import HistoryPrintSheet from "@/features/admin/history/HistoryPrintSheet";
import { historySheet, pdfFileName, PRINT_SECTIONS, type PrintSection, type Sheet } from "@/features/admin/history/historySheet";
import PeriodBar from "@/features/admin/history/PeriodBar";
import { ALL, filterOrders } from "@/features/admin/history/historyStats";
import { historyHref, parseHistoryView, shiftView, viewRange, viewTitle, type HistoryView } from "@/features/admin/history/historyView";
import OrderWindow from "@/features/admin/orders/OrderWindow";
import { useOrderWindow } from "@/features/admin/orders/useOrderWindow";
import BestSellers from "@/features/admin/statistics/BestSellers";
import Board from "@/features/admin/statistics/Board";
import { soldBetween } from "@/features/admin/statistics/statisticsView";
import { algiersDate } from "@/lib/algiersTime";
import { errorMessage } from "@/lib/errors";
import { useDebouncedValue } from "@/lib/useDebouncedValue";

// Les canaux (17/11, lot 4) : le Total, puis ce que rapporte chaque canal. Chaque canal change tous les chiffres de la page.
const TABS: { type: HistoryChannelType | undefined; label: string }[] = [
  { type: undefined, label: "Total" },
  ...CHANNEL_ORDER.map((type) => ({ type, label: CHANNEL_LABELS[type] })),
];

type Detail = "overview" | "best" | "orders" | "days" | "changes";

// « vs novembre 2026 », « vs 2025 », « vs la veille » : la période à laquelle on compare.
function versusText(previous: HistoryView): string {
  if (previous.kind === "day") return "vs la veille";
  if (previous.kind === "week" || previous.kind === "custom") return "vs la période d'avant";
  return `vs ${viewTitle(previous).toLowerCase()}`;
}

export default function StatisticsPage() {
  return (
    <Suspense>
      <Statistics />
    </Suspense>
  );
}

// La page Statistiques (16/12), qui a repris l'Historique : une période et un canal, puis la vue d'ensemble (chiffres et
// graphiques), les meilleures ventes, chaque vente, le jour par jour et les modifications. « Imprimer » sort une feuille A4
// choisie. Pour le patron et le responsable magasin ; le bénéfice reste derrière le code.
function Statistics() {
  const router = useRouter();
  const params = useSearchParams();
  // Un « aujourd'hui » figé au montage : la page ne doit pas changer de jour sous les yeux.
  const [today] = useState(() => algiersDate(new Date()));
  const view = parseHistoryView(params, today);
  const range = viewRange(view);
  const { from, to } = range;
  const previousView = shiftView(view, -1);
  const previousRange = viewRange(previousView);
  const repairTab = view.type === "repair";

  const [q, setQ] = useState("");
  // La recherche attend une pause dans la saisie : chaque touche relancerait tout l'historique.
  const search = useDebouncedValue(q.trim());
  // Toute la liste, sans la coupe à 500 : les graphiques et le détail des meilleures ventes comptent chaque vente.
  const { currentData: data, error, isFetching } = useHistoryQuery({ from, to, type: view.type, q: search || undefined, full: "true" });
  const statistics = useStatisticsQuery({ from, to, type: view.type });
  // La période d'avant, pour les écarts des chiffres clés (la recherche ne change pas les chiffres : elle n'y est pas).
  const previous = useHistoryQuery({ ...previousRange, type: view.type });

  // Un lien vers une vente (`?voir=ventes`) ouvre directement la liste.
  const [detail, setDetail] = useState<Detail>(params.get("voir") === "ventes" ? "orders" : "overview");
  // Les filtres et la page de la liste. Ils sont rangés avec la période, le canal et la recherche pour lesquels ils ont été
  // choisis : si l'un des trois change, la liste repart de la page 1 (les filtres, eux, restent).
  const listKey = `${from}|${view.type ?? ""}|${search}`;
  const [listState, setListState] = useState<ListView & { key: string }>({ ...FIRST_LIST, key: listKey });
  const list: ListView = listState.key === listKey ? listState : { ...listState, page: 1 };
  const changeList = (change: Partial<ListView>) => setListState({ ...list, page: 1, ...change, key: listKey });

  const orderWindow = useOrderWindow();
  const { isVisible, reveal } = useCosts();
  const [printOpen, setPrintOpen] = useState(false);
  // La dernière feuille imprimée, posée dans la page (voir `print`).
  const [printJob, setPrintJob] = useState<Sheet | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  // La liste complète (sans la coupe à 500) pour la feuille, chargée DÈS l'ouverture de la fenêtre Imprimer (correctif du
  // 06/12) : au clic, tout est prêt et l'impression part dans le clic lui-même. Avant, elle partait après ce chargement ;
  // en ligne, l'API met quelques secondes, et le navigateur ignorait alors une impression qui ne suivait plus un clic.
  // `currentData` : la liste de la période et des filtres affichés, jamais celle d'avant pendant un rechargement.
  const full = useHistoryQuery({ from, to, type: view.type, q: search || undefined, full: "true" }, { skip: !printOpen || repairTab });

  const go = (next: Partial<typeof view>) => router.replace(historyHref({ ...view, ...next }));
  const hrefFor = (type: HistoryChannelType | undefined) => historyHref({ ...view, type });

  const channelText = view.type ? CHANNEL_LABELS[view.type] : "Tous les canaux";
  const filterParts = [
    list.status !== ALL ? `statut ${STATUS_LABELS[list.status]}` : null,
    list.method !== ALL ? `paiement ${PAYMENT_METHOD_LABELS[list.method]}` : null,
    search ? `recherche « ${search} »` : null,
  ].filter((part): part is string => part !== null);
  const printSummary = [channelText, viewTitle(view), ...filterParts].join(" · ");

  // Tout se passe dans le clic, sans attente : la feuille est posée dans la page (PrintCopy) avec `flushSync`, qui l'écrit
  // tout de suite au lieu d'attendre le prochain rendu, puis l'impression s'ouvre. La feuille RESTE ensuite dans la page,
  // invisible à l'écran (.print-only), jusqu'à la prochaine impression qui la remplace (correctif mobile du 06/12) : sur
  // téléphone, `window.print()` rend la main tout de suite et prépare l'aperçu après, et `afterprint` part presque aussitôt.
  // Effacer la feuille à ce moment-là laissait l'aperçu sans rien à imprimer. La facture fait pareil (copie toujours posée).
  const needsList = !repairTab;
  // Le contenu de la feuille (historySheet), le même pour l'impression et pour le PDF. null : pas encore prêt.
  function sheetFor(sections: PrintSection[]): Sheet | null {
    if (!data || (needsList && !full.currentData)) return null;
    return historySheet({
      sections,
      title: `Statistiques · ${channelText}`,
      subtitle: viewTitle(view),
      filters: filterParts.length > 0 ? filterParts.join(", ") : null,
      data,
      previous: previous.data?.totals,
      versus: versusText(previousView),
      tab: view.type,
      // La liste complète, avec les mêmes filtres que l'écran.
      orders: sections.includes("orders") && full.currentData ? filterOrders(full.currentData.orders, list) : [],
      showProfit: isVisible(PROFIT_KEY),
    });
  }

  function print(sections: PrintSection[]) {
    const sheet = sheetFor(sections);
    if (!sheet) return;
    flushSync(() => {
      setPrintOpen(false);
      setPrintJob(sheet);
    });
    window.print();
  }

  // Le PDF à télécharger (06/12, demande de Mehdi : sur téléphone, on télécharge au lieu d'imprimer). jsPDF n'est chargé
  // qu'ici, au premier besoin : `import()` le va chercher à part, la page reste légère pour qui ne télécharge rien. Il est
  // déjà demandé à l'ouverture de la fenêtre (`openPrint`), donc presque toujours prêt au clic.
  async function download(sections: PrintSection[]) {
    const sheet = sheetFor(sections);
    if (!sheet) return;
    setPdfError(null);
    try {
      const { downloadHistoryPdf } = await import("@/features/admin/history/historyPdf");
      downloadHistoryPdf(sheet, pdfFileName([sheet.subtitle, channelText]));
      setPrintOpen(false);
    } catch (failure) {
      setPdfError(errorMessage(failure));
    }
  }

  function openPrint() {
    setPdfError(null);
    setPrintOpen(true);
    void import("@/features/admin/history/historyPdf");
  }

  const lines = statistics.currentData?.lines ?? [];
  const hasCosts = lines.some((line) => line.units > line.unknownCostUnits);
  const details: { key: Detail; label: string; count?: number }[] = [
    { key: "overview", label: "Vue d'ensemble" },
    { key: "best", label: "Meilleures ventes" },
    { key: "orders", label: repairTab ? "Réparations" : "Ventes et commandes", count: data ? (repairTab ? data.repairs.length : data.orders.length) : undefined },
    { key: "days", label: "Jour par jour", count: data?.days.length },
    { key: "changes", label: "Modifications", count: data?.changes.length },
  ];

  return (
    <div className="stats min-w-0 max-w-7xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl">Statistiques</h1>
        <div className="flex flex-wrap gap-2">
          {hasCosts && !isVisible(PROFIT_KEY) ? (
            <button type="button" className="btn btn-secondary btn-small" onClick={() => reveal(PROFIT_KEY)}>
              Afficher le bénéfice
            </button>
          ) : null}
          <button type="button" className="btn btn-primary btn-small" disabled={!data} onClick={openPrint}>
            Imprimer
          </button>
        </div>
      </div>

      <PeriodBar view={view} today={today} onChange={go} />

      {/* Un lien et non un bouton : l'animation de page se prépare au clic sur un lien (ShopPageTransition). Sur
          téléphone, le rail passe à la ligne : tous les canaux restent visibles, sans barre de défilement. */}
      <nav aria-label="Canal de vente" className="segmented">
        {TABS.map((tab) => (
          <Link key={tab.type ?? "total"} replace scroll={false} href={hrefFor(tab.type)} aria-current={view.type === tab.type ? "page" : undefined}>
            {tab.label}
          </Link>
        ))}
      </nav>

      {error ? (
        <p role="alert" className="field-error">
          {errorMessage(error)}
        </p>
      ) : null}

      {data ? (
        <div className={isFetching ? "space-y-4 opacity-70 transition-opacity" : "space-y-4 transition-opacity"} aria-busy={isFetching}>
          <div role="group" aria-label="Ce qu'on regarde" className="segmented max-w-full overflow-x-auto">
            {details.map((item) => (
              <button key={item.key} type="button" aria-pressed={detail === item.key} onClick={() => setDetail(item.key)}>
                {item.label}
                {item.count !== undefined ? <span className="text-xs tabular-nums opacity-80">{item.count}</span> : null}
              </button>
            ))}
          </div>

          {detail === "overview" && statistics.currentData ? (
            <Board
              history={data}
              statistics={statistics.currentData}
              previous={previous.currentData?.totals}
              range={range}
              tab={view.type}
              versus={versusText(previousView)}
              hrefFor={hrefFor}
            />
          ) : null}
          {detail === "best" && statistics.currentData ? (
            <BestSellers lines={lines} orders={soldBetween(data.orders, from, to)} showProfit={isVisible(PROFIT_KEY)} onOpen={orderWindow.open} />
          ) : null}
          {(detail === "overview" || detail === "best") && !statistics.currentData ? (
            statistics.error ? (
              <p role="alert" className="field-error">
                {errorMessage(statistics.error)}
              </p>
            ) : (
              <p className="text-ink-muted">Chargement…</p>
            )
          ) : null}
          {detail === "orders" ? (
            <HistoryOrdersPanel data={data} repairTab={repairTab} list={list} onList={changeList} q={q} onQ={setQ} onOpen={orderWindow.open} />
          ) : null}
          {detail === "days" ? (
            data.days.length === 0 ? <p className="card p-6 text-ink-muted">Aucun mouvement sur cette période.</p> : <HistoryDays days={data.days} tab={view.type} />
          ) : null}
          {detail === "changes" ? (
            data.changes.length === 0 ? <p className="card p-6 text-ink-muted">Aucune modification sur cette période.</p> : <HistoryChanges changes={data.changes} />
          ) : null}
        </div>
      ) : (
        <p className="text-ink-muted">Chargement…</p>
      )}

      <HistoryPrintDialog
        choices={PRINT_SECTIONS}
        initial={["summary", "orders"]}
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        onPrint={print}
        onDownload={download}
        busy={needsList && !full.currentData && !full.error}
        error={full.error ? errorMessage(full.error) : pdfError}
        profitVisible={isVisible(PROFIT_KEY)}
        onRevealProfit={() => reveal(PROFIT_KEY)}
        summary={printSummary}
      />

      {printJob ? (
        <PrintCopy>
          <HistoryPrintSheet sheet={printJob} />
        </PrintCopy>
      ) : null}

      <OrderWindow id={orderWindow.id} onClose={orderWindow.close} />
    </div>
  );
}
