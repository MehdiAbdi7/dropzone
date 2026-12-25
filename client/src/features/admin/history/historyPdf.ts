import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { ACCENTS, loadExportLogo, NIGHT, RED_SOFT, ZEBRA } from "@/features/admin/export/excelTheme";
import type { Sheet, SheetBlock, SheetTable } from "./historySheet";

// Le PDF de l'Historique (06/12, demande de Mehdi : sur téléphone, on TÉLÉCHARGE l'historique au lieu de l'imprimer).
// Fabriqué dans le navigateur avec jsPDF (la page) et jspdf-autotable (les tableaux : coupés proprement d'une feuille à
// l'autre, en-tête répété en haut de chaque feuille). Il lit le même modèle que la feuille imprimée (historySheet.ts).
// Ce fichier n'est chargé qu'au besoin (`import()` dans la page) : la page de l'Historique reste légère.

const MARGIN = 10; // mm
const GREY = 90;
// La place qu'il faut sous le titre d'une partie pour son en-tête et ses premières lignes ; sinon elle commence la feuille d'après.
const BLOCK_START = 40; // mm

// Les polices de base de jsPDF ne connaissent pas certains caractères : l'espace fine qui sépare les milliers
// (« 174 000 DA ») et le signe moins typographique. Ils sont remplacés par leurs équivalents simples.
const clean = (text: string) => text.replace(/[  ]/g, " ").replace(/−/g, "-");

// La hauteur où le prochain élément commence, après le dernier tableau dessiné.
// La largeur utile de la feuille A4 paysage, pour traduire les % des colonnes en mm.
const USABLE_WIDTH = 297 - 2 * MARGIN;
const lastTableBottom = (doc: jsPDF) => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

function drawTable(doc: jsPDF, table: SheetTable, startY: number, blockAccent: SheetBlock["accent"]) {
  const { main, soft } = ACCENTS[table.accent ?? blockAccent ?? "new"];
  autoTable(doc, {
    startY,
    margin: { left: MARGIN, right: MARGIN },
    head: [table.head.map(clean)],
    // Une première case étalée (`spans`) couvre les cases suivantes de sa ligne : elles ne sont pas écrites.
    body: table.rows.map((row, index) => {
      const span = table.spans?.[index] ?? 1;
      return span > 1 ? [{ content: clean(row[0]), colSpan: span }, ...row.slice(span).map(clean)] : row.map(clean);
    }),
    foot: table.foot ? [table.foot.map(clean)] : undefined,
    // La ligne de total seulement à la fin du tableau, pas en bas de chaque feuille.
    showFoot: "lastPage",
    // Une vente sur deux lignes (l'article, puis sa référence et son IMEI) ne se coupe pas entre deux feuilles.
    rowPageBreak: "avoid",
    theme: "plain",
    styles: { font: "helvetica", fontSize: table.dense ? 6.5 : 8, cellPadding: table.dense ? 1 : table.title ? 3 : 1.2, textColor: 0, lineColor: [74, 86, 128], lineWidth: { bottom: 0.25 } },
    headStyles: { fillColor: main, textColor: 255, fontStyle: "bold", fontSize: table.dense ? 6 : 7 },
    footStyles: { fillColor: NIGHT, textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: ZEBRA },
    // L'en-tête et le total ne reçoivent pas les `columnStyles` (ils ne valent que pour le corps) : sans ceci, le titre d'une
    // colonne de chiffres restait à gauche, décalé de ses valeurs.
    didParseCell: (hook) => {
      if (hook.section !== "body" && table.numeric.includes(hook.column.index)) hook.cell.styles.halign = "right";
      if (hook.section === "body" && table.boldRows?.includes(hook.row.index)) hook.cell.styles.fontStyle = "bold";
      if (hook.section === "body" && table.shadedRows?.includes(hook.row.index)) Object.assign(hook.cell.styles, { fillColor: soft, textColor: main });
      if (hook.section === "body" && table.alertColumns?.includes(hook.column.index) && hook.cell.text.join("")) Object.assign(hook.cell.styles, { fillColor: RED_SOFT, textColor: ACCENTS.refurbished.head });
      if (hook.section === "body" && table.totalRows?.includes(hook.row.index)) Object.assign(hook.cell.styles, { fillColor: NIGHT, textColor: 255 });
    },
    // Les colonnes de chiffres à droite et sans retour à la ligne, la valeur d'un indicateur en gras.
    columnStyles: Object.fromEntries(
      table.head.map((_, index) => [
        index,
        {
          ...(table.numeric.includes(index) ? { halign: "right" as const, ...(table.widths ? {} : { cellWidth: "wrap" as const }) } : {}),
          ...(table.widths ? { cellWidth: (table.widths[index] / 100) * USABLE_WIDTH } : {}),
          ...(table.bold?.includes(index) ? { fontStyle: "bold" as const } : {}),
        },
      ]),
    ),
  });
  return lastTableBottom(doc);
}

// Le document, sans le télécharger : séparé de `downloadHistoryPdf` pour que les tests puissent le regarder.
export function buildHistoryPdf(sheet: Sheet, logo: string | null = null): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();

  // Une ligne de texte, puis on descend. Passe à une nouvelle feuille si le bas est atteint.
  let y = MARGIN + 4;
  const line = (text: string, size: number, bold = false, color: string | number = 0) => {
    if (y > height - MARGIN - 10) {
      doc.addPage();
      y = MARGIN + 4;
    }
    doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size).setTextColor(color as string);
    // Un texte trop long passe à la ligne : on descend d'autant de lignes qu'il en prend.
    const lines: string[] = doc.splitTextToSize(clean(text), width - 2 * MARGIN);
    doc.text(lines, MARGIN, y);
    y += lines.length * size * 0.45;
  };

  // Le bandeau du haut, comme sur l'Excel et le papier : le logo, le titre, la période, les filtres, la date à droite.
  const LEFT = MARGIN + 46;
  const wrapped = (text: string, size: number, bold: boolean): string[] => doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size).splitTextToSize(clean(text), width - LEFT - MARGIN - 4);
  const heading = [
    { lines: wrapped(sheet.title, 13, true), size: 13, bold: true },
    { lines: wrapped(sheet.subtitle, 9, false), size: 9, bold: false },
    ...(sheet.filters ? [{ lines: wrapped(`Filtres : ${sheet.filters}`, 8, false), size: 8, bold: false }] : []),
    { lines: [clean(`Imprimé le ${sheet.printedAt}`)], size: 8, bold: false },
  ];
  const tall = Math.max(20, heading.reduce((sum, { lines, size }) => sum + lines.length * size * 0.45, 0) + 8);
  doc.setFillColor(NIGHT).rect(MARGIN, MARGIN, width - 2 * MARGIN, tall, "F");
  doc.setFillColor(ACCENTS.new.main).rect(MARGIN, MARGIN + tall, width - 2 * MARGIN, 1.2, "F");
  if (logo) doc.addImage(logo, "PNG", MARGIN + 4, MARGIN + tall / 2 - 5, 35, 10);
  else doc.setFont("helvetica", "bold").setFontSize(16).setTextColor(255).text("DropZone", MARGIN + 5, MARGIN + tall / 2 + 2);
  y = MARGIN + 8;
  for (const { lines, size, bold } of heading) {
    doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size).setTextColor(255).text(lines, LEFT, y);
    y += lines.length * size * 0.45;
  }
  y = MARGIN + tall + 8;
  for (const note of sheet.notes) line(note, 8, false, GREY);

  for (const block of sheet.blocks) {
    y += 6;
    if (y > height - MARGIN - BLOCK_START) {
      doc.addPage();
      y = MARGIN + 4;
    }
    const { main } = ACCENTS[block.accent ?? "new"];
    line(block.title, 11, true, main);
    doc.setDrawColor(main).setLineWidth(0.4).line(MARGIN, y - 3, width - MARGIN, y - 3);
    if (block.empty) {
      line(block.empty, 8);
      continue;
    }
    for (const [index, table] of block.tables.entries()) {
      // Le titre du tableau (le catalogue : « iPhone · iPhone 15 »), en gras juste au-dessus.
      if (table.title && index === 0) y += 3;
      if (table.title) line(table.title, 10, true, ACCENTS[table.accent ?? "new"].main);
      if (table.title) y += 3;
      y = drawTable(doc, table, y, block.accent) + (table.title ? 14 : 3);
      // Les notes du Bilan juste sous son premier tableau, comme sur la feuille imprimée.
      if (index === 0) for (const note of block.notes) line(note, 8, false, GREY);
    }
  }

  // Le numéro de chaque feuille en bas à droite, une fois qu'on connaît le nombre total.
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(GREY);
    doc.text(`Page ${page} sur ${pages}`, width - MARGIN, height - 6, { align: "right" });
  }
  return doc;
}

// jsPDF veut l'image écrite en texte (« data:image/png;base64,… »).
const asDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

// Le téléchargement : `save` donne le fichier au navigateur (sur téléphone, il arrive dans les Téléchargements).
export async function downloadHistoryPdf(sheet: Sheet, fileName: string) {
  const logo = await loadExportLogo();
  buildHistoryPdf(sheet, logo ? await asDataUrl(logo) : null).save(fileName);
}
