"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { flushSync } from "react-dom";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import PrintCopy from "@/components/ui/PrintCopy";
import { useClearExpensesMutation, useDeleteExpenseMutation, useExpenseCategoriesQuery, useExpensesQuery, type Expense } from "@/features/admin/api/expensesApi";
import { useHistoryQuery } from "@/features/admin/api/historyApi";
import { Cost, useCosts } from "@/features/admin/costs/CostGuard";
import CategoriesDialog from "@/features/admin/expenses/CategoriesDialog";
import ChargesPanel from "@/features/admin/expenses/ChargesPanel";
import ExpenseFormDialog from "@/features/admin/expenses/ExpenseFormDialog";
import { EXPENSE_PRINT_SECTIONS, expensesSheet, type ExpensePrintSection } from "@/features/admin/expenses/expensesSheet";
import { expensesHref, netProfit } from "@/features/admin/expenses/expensesView";
import VoidExpenseDialog from "@/features/admin/expenses/VoidExpenseDialog";
import HistoryPrintDialog from "@/features/admin/history/HistoryPrintDialog";
import HistoryPrintSheet from "@/features/admin/history/HistoryPrintSheet";
import { PROFIT_KEY, Tile } from "@/features/admin/history/HistoryKpis";
import { fullDate, pdfFileName, type Sheet } from "@/features/admin/history/historySheet";
import PeriodBar from "@/features/admin/history/PeriodBar";
import { parseHistoryView } from "@/features/admin/history/historyView";
import { algiersDate } from "@/lib/algiersTime";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import { periodLabel, periodRange } from "@/lib/period";

export default function ExpensesPage() {
  return (
    <Suspense>
      <Expenses />
    </Suspense>
  );
}

// Les dépenses du patron (06/12) : il enregistre CHAQUE dépense (électricité, loyer, retour, pièces, achat de PC…) dans une
// catégorie qu'il a nommée lui-même, avec une description, une date, un montant. La période (jour, mois, année) donne les
// totaux et le cumul par catégorie. Les charges fixes (loyer, salaires…) se paient à leur échéance. Une dépense ne se supprime jamais :
// elle se corrige ou s'annule, avec une trace. Les achats de marchandise sont comptés à part : ils ne diminuent pas le
// bénéfice net, le prix d'achat des produits vendus étant déjà retranché dans le bénéfice des ventes. Admin seulement.
function Expenses() {
  const router = useRouter();
  const params = useSearchParams();
  const [today] = useState(() => algiersDate(new Date()));
  const view = parseHistoryView(params, today);
  const { from, to } = periodRange(view.kind, view.anchor);

  const { data, error, isFetching } = useExpensesQuery({ from, to });
  const [clearAll] = useClearExpensesMutation();
  const categories = useExpenseCategoriesQuery();
  // Le bénéfice des ventes de la même période (l'Historique), pour montrer le bénéfice avant et après les charges.
  const history = useHistoryQuery({ from, to });
  const profit = history.data?.totals.profit ?? null;

  const { isVisible, reveal } = useCosts();
  const [form, setForm] = useState<{ expense?: Expense } | null>(null);
  const [voiding, setVoiding] = useState<Expense | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [printJob, setPrintJob] = useState<Sheet | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const go = (next: { kind: typeof view.kind; anchor: string }) => router.replace(expensesHref(next));
  const defaultDate = view.kind === "day" && view.anchor <= today ? view.anchor : today;
  const label = periodLabel(view.kind, view.anchor);

  function sheetFor(sections: ExpensePrintSection[]): Sheet | null {
    if (!data) return null;
    return expensesSheet({ sections, subtitle: label, data, profit, showAmounts: isVisible(PROFIT_KEY) });
  }

  // Même chemin que l'Historique : la feuille est posée dans la page dans le clic, puis l'impression s'ouvre.
  function print(sections: ExpensePrintSection[]) {
    const sheet = sheetFor(sections);
    if (!sheet) return;
    flushSync(() => {
      setPrintOpen(false);
      setPrintJob(sheet);
    });
    window.print();
  }

  async function download(sections: ExpensePrintSection[]) {
    const sheet = sheetFor(sections);
    if (!sheet) return;
    setPdfError(null);
    try {
      const { downloadHistoryPdf } = await import("@/features/admin/history/historyPdf");
      downloadHistoryPdf(sheet, pdfFileName([label], "depenses"));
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

  const totals = data?.totals;
  return (
    <div className="min-w-0 max-w-7xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl">Dépenses</h1>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary btn-small" onClick={() => setForm({})}>
            + Dépense
          </button>
          <button type="button" className="btn btn-secondary btn-small" onClick={() => setCategoriesOpen(true)}>
            Catégories
          </button>
          <button type="button" className="btn btn-secondary btn-small" disabled={!data} onClick={openPrint}>
            Imprimer
          </button>
        </div>
      </div>

      <PeriodBar kind={view.kind} anchor={view.anchor} today={today} onChange={go} />

      {error ? (
        <p role="alert" className="field-error">
          {errorMessage(error)}
        </p>
      ) : null}

      <ChargesPanel today={today} />

      {data && totals ? (
        <div className={isFetching ? "space-y-4 opacity-70 transition-opacity" : "space-y-4 transition-opacity"} aria-busy={isFetching}>
          <section aria-label="Chiffres de la période" className="grid gap-3 min-[360px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
            <Tile
              title="Bénéfice avant charges"
              value={
                <Cost label="Bénéfice avant charges" id={PROFIT_KEY}>
                  {profit === null ? "…" : formatPrice(profit)}
                </Cost>
              }
              delta={<span className="text-ink-muted">Ventes moins prix d&apos;achat</span>}
            />
            <Tile
              title="Charges"
              value={
                <Cost label="Charges" id={PROFIT_KEY}>
                  {formatPrice(data.counted)}
                </Cost>
              }
              delta={<span className="text-ink-muted">Loyer et charges fixes répartis par mois</span>}
            />
            <Tile
              title="Bénéfice net après charges"
              value={
                <Cost label="Bénéfice net" id={PROFIT_KEY}>
                  {profit === null ? "…" : formatPrice(netProfit(profit, data.counted))}
                </Cost>
              }
              delta={<span className="text-ink-muted">{label}</span>}
            />
            <Tile
              title="Achats de marchandise"
              value={
                <Cost label="Achats de marchandise" id={PROFIT_KEY}>
                  {formatPrice(totals.stock)}
                </Cost>
              }
              delta={<span className="text-ink-muted">À part, déjà dans le prix d&apos;achat</span>}
            />
            <Tile
              title="Total sorti"
              value={
                <Cost label="Total sorti" id={PROFIT_KEY}>
                  {formatPrice(totals.total)}
                </Cost>
              }
              delta={<span className="text-ink-muted">Charges et achats</span>}
            />
          </section>

          {data.shares.length > 0 ? (
            <section aria-label="Parts des charges fixes" className="card p-4">
              <h2 className="text-lg">Charges fixes comptées sur la période</h2>
              <p className="mb-2 text-xs text-ink-muted">La part de chaque paiement qui revient à {label}, même payé avant.</p>
              <ul className="divide-y divide-line">
                {data.shares.map((share) => (
                  <li key={share.name} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                    <span className="font-semibold">{share.name}</span>
                    <span className="font-display font-bold tabular-nums">
                      <Cost label={`Part de ${share.name}`} id={PROFIT_KEY}>
                        {formatPrice(share.amount)}
                      </Cost>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section aria-label="Cumul par catégorie" className="card p-4">
            <h2 className="mb-2 text-lg">Payé par catégorie</h2>
            {totals.byCategory.length === 0 ? (
              <p className="text-ink-muted">Aucune dépense sur cette période.</p>
            ) : (
              <ul className="divide-y divide-line">
                {totals.byCategory.map((category) => (
                  <li key={category.categoryId} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                    <span className="min-w-0">
                      <span className="font-semibold">{category.name}</span>
                      <span className="ml-2 text-xs text-ink-muted">
                        {category.count} dépense{category.count > 1 ? "s" : ""}
                        {category.isGoods ? " · achat de marchandise" : ""}
                      </span>
                    </span>
                    <span className="font-display font-bold tabular-nums">
                      <Cost label={`Total ${category.name}`} id={PROFIT_KEY}>
                        {formatPrice(category.total)}
                      </Cost>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label="Liste des dépenses" className="card p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg">
                Dépenses <span className="text-sm font-normal text-ink-muted">({data.expenses.length})</span>
              </h2>
              {data.expenses.length > 0 ? (
                <ConfirmDialog
                  trigger="Tout supprimer"
                  triggerClassName="btn btn-small border-red text-red hover:bg-red-soft"
                  title={`Supprimer les ${data.expenses.length} dépenses de ${label} ?`}
                  confirmLabel="Tout supprimer pour de bon"
                  onConfirm={() => void clearAll({ from: data.from, to: data.to })}
                >
                  Toutes les dépenses de cette période (annulées comprises) disparaissent pour de bon, avec leurs traces. Le bénéfice de l&apos;historique est recalculé.
                  Les catégories et les charges fixes restent. Ce clic ne se défait pas.
                </ConfirmDialog>
              ) : null}
            </div>
            {data.expenses.length === 0 ? (
              <p className="text-ink-muted">Rien de saisi sur cette période. « + Dépense » pour commencer.</p>
            ) : (
              <ul className="divide-y divide-line">
                {data.expenses.map((expense) => (
                  <ExpenseRow key={expense.id} expense={expense} onEdit={() => setForm({ expense })} onVoid={() => setVoiding(expense)} />
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : (
        <p className="text-ink-muted">Chargement…</p>
      )}

      {form ? <ExpenseFormDialog expense={form.expense} categories={categories.data ?? []} today={today} defaultDate={defaultDate} onClose={() => setForm(null)} /> : null}
      {voiding ? <VoidExpenseDialog expense={voiding} onClose={() => setVoiding(null)} /> : null}
      {categoriesOpen ? <CategoriesDialog onClose={() => setCategoriesOpen(false)} /> : null}

      <HistoryPrintDialog
        choices={EXPENSE_PRINT_SECTIONS}
        initial={["summary", "list"]}
        visibleText="Les montants seront imprimés."
        hiddenText="Montants masqués : ils ne seront pas imprimés."
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        onPrint={print}
        onDownload={download}
        busy={false}
        error={pdfError}
        profitVisible={isVisible(PROFIT_KEY)}
        onRevealProfit={() => reveal(PROFIT_KEY)}
        summary={`Dépenses · ${label}`}
      />

      {printJob ? (
        <PrintCopy>
          <HistoryPrintSheet sheet={printJob} />
        </PrintCopy>
      ) : null}
    </div>
  );
}

// Une dépense : sa date, sa catégorie, sa description, son montant. Une annulée reste visible, barrée, avec son motif ; les
// corrections sont écrites dessous (la trace).
function ExpenseRow({ expense, onEdit, onVoid }: { expense: Expense; onEdit: () => void; onVoid: () => void }) {
  const voided = expense.voidedAt !== null;
  const [remove, removeState] = useDeleteExpenseMutation();
  return (
    <li className="space-y-1 py-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className={`min-w-0 flex-1 basis-56 ${voided ? "text-ink-muted line-through" : ""}`}>
          <p className="font-semibold">{expense.description}</p>
          <p className="text-xs text-ink-muted">
            {fullDate(expense.spentOn)} · {expense.categoryName}
            {expense.isGoods ? " · achat de marchandise" : ""}
            {expense.chargePeriod ? " · charge fixe" : ""}
          </p>
          {expense.note ? <p className="text-xs text-ink-muted">{expense.note}</p> : null}
        </div>
        <span className={`font-display font-bold tabular-nums ${voided ? "text-ink-muted line-through" : ""}`}>
          <Cost label={`Montant de ${expense.description}`} id={PROFIT_KEY}>
            {formatPrice(expense.amount)}
          </Cost>
        </span>
        <div className="flex flex-wrap gap-2">
          {voided ? null : (
            <>
              <button type="button" className="btn btn-secondary btn-small" onClick={onEdit}>
                Corriger
              </button>
              <button type="button" className="btn btn-secondary btn-small" onClick={onVoid}>
                Annuler
              </button>
            </>
          )}
          {/* L'admin a la main totale (13/12) : supprimer efface la ligne et sa trace, sans retour. */}
          <ConfirmDialog
            trigger="Supprimer"
            triggerClassName="btn btn-small border-red text-red hover:bg-red-soft"
            title={`Supprimer « ${expense.description} » ?`}
            confirmLabel="Supprimer pour de bon"
            onConfirm={() => void remove(expense.id)}
          >
            La dépense disparaît de la liste et du bénéfice, avec sa trace de corrections. Ce clic ne se défait pas. Pour garder une trace, utilise « Annuler » à la place.
          </ConfirmDialog>
        </div>
      </div>
      {removeState.error ? (
        <p role="alert" className="field-error">
          {errorMessage(removeState.error)}
        </p>
      ) : null}
      {voided ? (
        <p className="text-xs text-red">
          Annulée{expense.voidedByName ? ` par ${expense.voidedByName}` : ""} : {expense.voidReason}
        </p>
      ) : null}
      {expense.changes
        .filter((change) => change.kind === "edited")
        .map((change) => (
          // La phrase d'une correction dit les montants (« 500 000 DA → 480 000 DA ») : elle suit le code des prix d'achat.
          <p key={change.id} className="text-xs text-ink-muted">
            <Cost label="Correction" id={PROFIT_KEY}>
              {change.summary}
              {change.userName ? ` (${change.userName})` : ""}
            </Cost>
          </p>
        ))}
    </li>
  );
}
