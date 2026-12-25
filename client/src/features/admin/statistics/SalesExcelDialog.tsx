"use client";

import { useEffect, useState } from "react";
import { DialogFooter } from "@/components/ui/DialogFooter";
import type { HistoryOrder, HistoryRepair } from "@/features/admin/api/historyApi";
import { useSoldItemsQuery } from "@/features/admin/api/statisticsApi";
import { useCosts } from "@/features/admin/costs/CostGuard";
import { loadExportLogo } from "@/features/admin/export/excelTheme";
import { preloadPaperLogo } from "@/features/admin/export/Paper";
import { pdfFileName } from "@/features/admin/history/historySheet";
import { PROFIT_KEY } from "@/features/admin/history/historyStats";
import EditDialog from "@/features/admin/products/EditDialog";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import { salesDocument, soldLines, type SalesDocument } from "./salesTables";

type Props = {
  range: { from: string; to: string };
  // « Décembre 2026 », puis ce que l'écran montre (canal, recherche).
  period: string;
  choices: string;
  // Les ventes et les réparations de l'écran. null : la liste arrive encore.
  orders: HistoryOrder[] | null;
  repairs: HistoryRepair[];
  onClose: () => void;
  onPrint: (sales: SalesDocument) => void;
};

// La fenêtre « Exporter les ventes » (25/12) : un fichier Excel, ou des feuilles A4, une ligne par article vendu. Le détail des fiches est demandé à
// l'ouverture. Le prix d'achat et le bénéfice : seulement si la case est cochée ET le code saisi.
export default function SalesExcelDialog({ range, period, choices, orders, repairs, onClose, onPrint }: Props) {
  const { currentData: items, error: loadError } = useSoldItemsQuery(range);
  const { isVisible, reveal } = useCosts();
  const [profit, setProfit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);
  const locked = profit && !isVisible(PROFIT_KEY);
  const ready = items !== undefined && orders !== null;
  const lines = ready ? soldLines(orders, items) : [];
  const units = lines.reduce((sum, { item }) => sum + item.quantity, 0);
  const total = lines.reduce((sum, { item }) => sum + item.unitPrice * item.quantity, 0);
  const plural = (value: number, word: string) => `${value} ${word}${value > 1 ? "s" : ""}`;
  const content = [
    ...(lines.length > 0 ? [`${plural(units, "article")} vendu${units > 1 ? "s" : ""}`, formatPrice(total)] : []),
    ...(repairs.length > 0 ? [plural(repairs.length, "réparation")] : []),
  ];

  useEffect(preloadPaperLogo, []);

  const sales = () => (ready && !locked ? salesDocument({ period, choices, orders, items, repairs, withProfit: profit }) : null);

  function print() {
    const document = sales();
    if (document) onPrint(document);
  }

  async function download() {
    const document = sales();
    if (!document) return;
    setError(null);
    setWriting(true);
    try {
      const [{ default: writeExcelFile }, { salesWorkbook }] = await Promise.all([import("write-excel-file/browser"), import("./salesExcel")]);
      const logo = await loadExportLogo();
      const sheets = salesWorkbook(document, logo);
      await writeExcelFile(sheets, { fontFamily: "Calibri", fontSize: 11 }).toFile(pdfFileName([period, choices], "ventes").replace(/\.pdf$/, ".xlsx"));
      onClose();
    } catch (failure) {
      setError(errorMessage(failure));
      setWriting(false);
    }
  }

  const problem = loadError ? errorMessage(loadError) : error;
  return (
    <EditDialog open title="Exporter les ventes" size="sm" onClose={onClose} closeLabel="Annuler">
      <div className="space-y-4">
        <p className="text-sm text-ink-muted">Un tableau pour les occasions, un pour les neufs. Une ligne par article : le client, la date, la fiche complète, la quantité et le prix de vente.</p>
        <div className="rounded-lg bg-surface-2 px-3 py-2.5">
          <p className="font-bold">{period}</p>
          <p className="text-sm text-ink-muted">{choices}</p>
          <p role="status" className="mt-1 text-sm">
            {ready ? content.join(" · ") || "Aucune vente sur cette période." : problem ? null : "Préparation des ventes…"}
          </p>
        </div>
        <label className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 ${profit ? "border-blue bg-blue/10" : "border-line bg-surface"}`}>
          <input type="checkbox" className="size-5 shrink-0 accent-[var(--blue)]" checked={profit} onChange={() => setProfit(!profit)} />
          <span className="font-semibold">Ajouter le prix d&apos;achat et le bénéfice</span>
        </label>
        {locked ? (
          <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
            Le code est demandé pour les écrire.
            <button type="button" className="btn btn-secondary btn-small" onClick={() => reveal(PROFIT_KEY)}>
              Saisir le code
            </button>
          </p>
        ) : null}
        {problem ? (
          <p role="alert" className="field-error">
            {problem}
          </p>
        ) : null}
        <DialogFooter>
          <button type="button" className="btn btn-secondary pointer-coarse:hidden" disabled={!ready || locked || content.length === 0} onClick={print}>
            Imprimer en A4
          </button>
          <button type="button" className="btn btn-primary" disabled={!ready || locked || writing || content.length === 0} onClick={download}>
            Télécharger l&apos;Excel
          </button>
        </DialogFooter>
      </div>
    </EditDialog>
  );
}
