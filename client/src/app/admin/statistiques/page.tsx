"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { CloseIcon, ExportIcon, PrinterIcon } from "@/components/ui/icons";
import PrintCopy from "@/components/ui/PrintCopy";
import { useHistoryQuery, type HistoryChannelType } from "@/features/admin/api/historyApi";
import { useStatisticsQuery } from "@/features/admin/api/statisticsApi";
import { useCosts } from "@/features/admin/costs/CostGuard";
import { CHANNEL_LABELS } from "@/features/admin/history/HistoryChannels";
import HistoryOrdersPanel, { FIRST_LIST, type ListView } from "@/features/admin/history/HistoryOrdersPanel";
import HistoryPrintDialog from "@/features/admin/history/HistoryPrintDialog";
import { preloadPaperLogo } from "@/features/admin/export/Paper";
import HistoryPrintSheet from "@/features/admin/history/HistoryPrintSheet";
import { historySheet, pdfFileName, PRINT_SECTIONS, type PrintSection, type Sheet } from "@/features/admin/history/historySheet";
import PeriodBar from "@/features/admin/history/PeriodBar";
import { filterOrders, PROFIT_KEY } from "@/features/admin/history/historyStats";
import { compareText, historyHref, parseHistoryView, shiftView, viewRange, viewTitle, type HistoryView } from "@/features/admin/history/historyView";
import OrderWindow from "@/features/admin/orders/OrderWindow";
import { useOrderWindow } from "@/features/admin/orders/useOrderWindow";
import { HeadButton, PageActions, PageTabs } from "@/features/admin/PageSlots";
import Loading from "@/features/admin/ui/Loading";
import SalesExcelDialog from "@/features/admin/statistics/SalesExcelDialog";
import SalesPrintSheet from "@/features/admin/statistics/SalesPrintSheet";
import Summary from "@/features/admin/statistics/Summary";
import { algiersDate } from "@/lib/algiersTime";
import { errorMessage } from "@/lib/errors";
import { useDebouncedValue } from "@/lib/useDebouncedValue";

// Deux onglets (16/12) : le résumé et toutes les ventes. Le jour par jour se lit sur le graphique du résumé, et reste dans
// la feuille imprimée ; les modifications ne servent plus aux gérants.
type Detail = "overview" | "orders";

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

// La page Statistiques (16/12, refaite le même jour pour les gérants) : une période, puis le résumé (ce qu'on a vendu,
// l'argent reçu, le bénéfice, le graphique, où et quoi), toutes les ventes et les modifications. Toucher un canal dans le
// résumé ne garde que lui ; une étiquette en haut le dit et le retire. « Imprimer » sort une feuille A4 choisie. Pour le
// patron et le responsable magasin ; le bénéfice reste derrière le code.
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
  const { currentData: data, error, isFetching } = useHistoryQuery({ from, to, type: view.type, full: "true" });
  // La recherche est une demande à part, pour la liste seule : avec celle de la page, chaque recherche remplaçait tout par
  // « Chargement… », barre de recherche comprise, et le clavier se fermait. `found.data` garde les derniers résultats
  // pendant que les suivants arrivent.
  const found = useHistoryQuery({ from, to, type: view.type, q: search, full: "true" }, { skip: !search });
  const listData = search ? (found.data ?? data) : data;
  const exported = search ? found.currentData : data;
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
  const [excelOpen, setExcelOpen] = useState(false);
  // La dernière feuille imprimée, posée dans la page (voir `print`).
  const [printJob, setPrintJob] = useState<ReactNode>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  // La liste complète (sans la coupe à 500) pour la feuille, chargée DÈS l'ouverture de la fenêtre Imprimer (correctif du
  // 06/12) : au clic, tout est prêt et l'impression part dans le clic lui-même. Avant, elle partait après ce chargement ;
  // en ligne, l'API met quelques secondes, et le navigateur ignorait alors une impression qui ne suivait plus un clic.
  // `currentData` : la liste de la période et des filtres affichés, jamais celle d'avant pendant un rechargement.
  const full = useHistoryQuery({ from, to, type: view.type, q: search || undefined, full: "true" }, { skip: !printOpen || repairTab });

  const go = (next: Partial<typeof view>) => router.replace(historyHref({ ...view, ...next }), { scroll: false });

  const channelText = view.type ? CHANNEL_LABELS[view.type] : "Tous les canaux";
  const filterParts = search ? [`recherche « ${search} »`] : [];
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
      data: search ? (found.currentData ?? data) : data,
      previous: previous.data?.totals,
      versus: versusText(previousView),
      tab: view.type,
      // La liste complète, avec les mêmes filtres que l'écran.
      orders: sections.includes("orders") && full.currentData ? filterOrders(full.currentData, list) : [],
      showProfit: isVisible(PROFIT_KEY),
    });
  }

  function print(sections: PrintSection[]) {
    const sheet = sheetFor(sections);
    if (!sheet) return;
    printNow(<HistoryPrintSheet sheet={sheet} />);
  }

  // Une seule feuille à la fois dans la page : la dernière demandée, statistiques ou ventes détaillées.
  function printNow(sheet: ReactNode) {
    flushSync(() => {
      setPrintOpen(false);
      setExcelOpen(false);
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
      await downloadHistoryPdf(sheet, pdfFileName([sheet.subtitle, channelText]));
      setPrintOpen(false);
    } catch (failure) {
      setPdfError(errorMessage(failure));
    }
  }

  function openPrint() {
    setPdfError(null);
    setPrintOpen(true);
    void import("@/features/admin/history/historyPdf");
    preloadPaperLogo();
  }

  const details: { key: Detail; label: string; count?: number }[] = [
    { key: "overview", label: "Résumé" },
    { key: "orders", label: repairTab ? "Réparations" : "Toutes les ventes", count: listData ? (repairTab ? listData.repairs.length : filterOrders(listData, list).length) : undefined },
  ];

  return (
    <div className="stats min-w-0 space-y-4">
      <PageTabs>
        <div role="group" aria-label="Ce qu'on regarde" className="segmented">
          {details.map((item) => (
            <button key={item.key} type="button" aria-pressed={detail === item.key} onClick={() => setDetail(item.key)}>
              {item.label}
              {item.count !== undefined ? <span className="text-xs tabular-nums opacity-80">{item.count}</span> : null}
            </button>
          ))}
        </div>
      </PageTabs>
      <PageActions>
        <HeadButton icon={ExportIcon} label="Excel" disabled={!data} onClick={() => setExcelOpen(true)} />
        <HeadButton icon={PrinterIcon} label="Imprimer" disabled={!data} onClick={openPrint} />
      </PageActions>

      <PeriodBar view={view} today={today} onChange={go} />

      {/* Le canal choisi en touchant « Où on a vendu » : dit clairement, et retiré d'un geste. */}
      {view.type ? (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-ink-muted">Seulement :</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-soft pl-4 font-bold text-blue-ink">
            {CHANNEL_LABELS[view.type]}
            <button type="button" className="row-icon" aria-label="Retirer ce filtre" title="Retirer ce filtre" onClick={() => go({ type: undefined })}>
              <CloseIcon size={16} />
            </button>
          </span>
        </p>
      ) : null}

      {error || found.error ? (
        <p role="alert" className="field-error">
          {errorMessage(error ?? found.error)}
        </p>
      ) : null}

      {data && listData ? (
        <div className={isFetching ? "space-y-4 opacity-70 transition-opacity" : "space-y-4 transition-opacity"} aria-busy={isFetching}>
          {detail === "overview" && statistics.currentData ? (
            <Summary
              history={data}
              statistics={statistics.currentData}
              previous={previous.currentData?.totals}
              range={range}
              view={view}
              today={today}
              compare={compareText(view, today)}
              onChannel={(type: HistoryChannelType) => go({ type: view.type === type ? undefined : type })}
              onPrevious={() => go(shiftView(view, -1))}
            />
          ) : null}
          {detail === "overview" && !statistics.currentData ? (
            statistics.error ? (
              <p role="alert" className="field-error">
                {errorMessage(statistics.error)}
              </p>
            ) : (
              <Loading />
            )
          ) : null}
          {detail === "orders" ? (
            <HistoryOrdersPanel
              data={listData}
              type={view.type}
              onType={(type) => go({ type })}
              list={list}
              onList={changeList}
              q={q}
              onQ={setQ}
              onOpen={orderWindow.open}
            />
          ) : null}
        </div>
      ) : (
        <Loading />
      )}

      {/* Les ventes de l'écran, avec la recherche en cours : `currentData`, jamais la liste d'avant pendant un rechargement. */}
      {excelOpen ? (
        <SalesExcelDialog
          range={range}
          period={viewTitle(view)}
          choices={[channelText, ...filterParts].join(" · ")}
          orders={exported ? filterOrders(exported, list) : null}
          repairs={exported?.repairs ?? []}
          onClose={() => setExcelOpen(false)}
          onPrint={(sales) => printNow(<SalesPrintSheet sales={sales} />)}
        />
      ) : null}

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
        <PrintCopy>{printJob}</PrintCopy>
      ) : null}

      <OrderWindow id={orderWindow.id} onClose={orderWindow.close} details />
    </div>
  );
}
