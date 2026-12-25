"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { ExportIcon } from "@/components/ui/icons";
import PrintCopy from "@/components/ui/PrintCopy";
import { loadExportLogo } from "@/features/admin/export/excelTheme";
import { preloadPaperLogo } from "@/features/admin/export/Paper";
import HistoryPrintSheet from "@/features/admin/history/HistoryPrintSheet";
import { pdfFileName, type Sheet } from "@/features/admin/history/historySheet";
import { HeadButton } from "@/features/admin/PageSlots";
import { algiersDate } from "@/lib/algiersTime";
import { errorMessage } from "@/lib/errors";
import type { ExcelInput } from "./stockExcel";
import type { ExportScope } from "./stockExport";
import StockExportDialog from "./StockExportDialog";
import { stockSheet } from "./stockSheet";

// Le bouton « Exporter » de l'onglet Stock, dans l'en-tête de la page, avec sa fenêtre et la copie qui s'imprime. `scope` : ce
// que la page regarde (une catégorie, une marque, une série), coché d'avance ; sans lui, tout le stock. Impression : la feuille
// est posée dans la page DANS le clic (flushSync) puis l'impression s'ouvre. Le PDF et l'Excel sont fabriqués dans le
// navigateur, avec des bibliothèques chargées seulement au besoin.
export default function StockExportButton({ scope = {} }: { scope?: ExportScope }) {
  const [open, setOpen] = useState(false);
  const [job, setJob] = useState<Sheet | null>(null);
  const [error, setError] = useState<string | null>(null);
  const day = algiersDate(new Date());

  function openDialog() {
    setError(null);
    setOpen(true);
    void import("@/features/admin/history/historyPdf");
    preloadPaperLogo();
  }

  async function run(work: () => Promise<void>) {
    setError(null);
    try {
      await work();
      setOpen(false);
    } catch (failure) {
      setError(errorMessage(failure));
    }
  }

  function print(input: ExcelInput) {
    flushSync(() => {
      setOpen(false);
      setJob(stockSheet(input));
    });
    window.print();
  }

  const pdf = (input: ExcelInput) =>
    run(async () => {
      const sheet = stockSheet(input);
      const { downloadHistoryPdf } = await import("@/features/admin/history/historyPdf");
      await downloadHistoryPdf(sheet, pdfFileName([sheet.title], "fiche"));
    });

  const excel = (input: ExcelInput) =>
    run(async () => {
      const [{ default: writeExcelFile }, { stockWorkbook }] = await Promise.all([import("write-excel-file/browser"), import("./stockExcel")]);
      const sheets = stockWorkbook(input, await loadExportLogo());
      // Le nom du fichier reprend son titre : « stock-dropzone-smartphones-apple-au-17-12-2026.xlsx ».
      const { title } = stockSheet(input);
      await writeExcelFile(sheets, { fontFamily: "Calibri", fontSize: 11 }).toFile(pdfFileName([title], "fiche").replace(/\.pdf$/, ".xlsx"));
    });

  return (
    <>
      <HeadButton icon={ExportIcon} label="Exporter" onClick={openDialog} />
      {open ? <StockExportDialog scope={scope} day={day} onClose={() => setOpen(false)} onExcel={excel} onPdf={pdf} onPrint={print} error={error} /> : null}
      {job ? (
        <PrintCopy>
          <HistoryPrintSheet sheet={job} />
        </PrintCopy>
      ) : null}
    </>
  );
}
