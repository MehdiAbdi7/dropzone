"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import PrintCopy from "@/components/ui/PrintCopy";
import HistoryPrintSheet from "@/features/admin/history/HistoryPrintSheet";
import { pdfFileName, type Sheet } from "@/features/admin/history/historySheet";
import { errorMessage } from "@/lib/errors";
import type { PrintScope } from "./catalogPrint";
import CatalogPrintDialog from "./CatalogPrintDialog";

// Le bouton « Imprimer » des pages du Catalogue (07/12), avec sa fenêtre et la copie qui s'imprime. `scope` : ce que la page
// regarde (une catégorie, une marque, une série), coché d'avance ; sans lui, tout le catalogue. Même chemin que l'Historique :
// la feuille est posée dans la page DANS le clic (flushSync) puis l'impression s'ouvre, et le PDF est fabriqué dans le navigateur
// (jsPDF n'est chargé qu'au besoin).
export default function CatalogPrintButton({ scope = {} }: { scope?: PrintScope }) {
  const [open, setOpen] = useState(false);
  const [job, setJob] = useState<Sheet | null>(null);
  const [error, setError] = useState<string | null>(null);

  function openDialog() {
    setError(null);
    setOpen(true);
    void import("@/features/admin/history/historyPdf");
  }

  function print(sheet: Sheet) {
    flushSync(() => {
      setOpen(false);
      setJob(sheet);
    });
    window.print();
  }

  async function download(sheet: Sheet) {
    setError(null);
    try {
      const { downloadHistoryPdf } = await import("@/features/admin/history/historyPdf");
      downloadHistoryPdf(sheet, pdfFileName([sheet.subtitle], "catalogue"));
      setOpen(false);
    } catch (failure) {
      setError(errorMessage(failure));
    }
  }

  return (
    <>
      <button type="button" className="btn btn-secondary btn-small" onClick={openDialog}>
        Imprimer
      </button>
      {open ? <CatalogPrintDialog scope={scope} onClose={() => setOpen(false)} onPrint={print} onDownload={download} error={error} /> : null}
      {job ? (
        <PrintCopy>
          <HistoryPrintSheet sheet={job} />
        </PrintCopy>
      ) : null}
    </>
  );
}
