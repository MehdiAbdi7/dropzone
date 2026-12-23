import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import type { Sheet, SheetTable } from "./historySheet";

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

function drawTable(doc: jsPDF, table: SheetTable, startY: number) {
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
    styles: { font: "helvetica", fontSize: table.dense ? 6.5 : 8, cellPadding: table.dense ? 1 : table.title ? 3 : 1.2, textColor: 0, lineColor: 210, lineWidth: { bottom: 0.2 } },
    headStyles: { fillColor: 240, fontStyle: "bold", fontSize: table.dense ? 6 : 7 },
    footStyles: { fontStyle: "bold" },
    // L'en-tête et le total ne reçoivent pas les `columnStyles` (ils ne valent que pour le corps) : sans ceci, le titre d'une
    // colonne de chiffres restait à gauche, décalé de ses valeurs.
    didParseCell: (hook) => {
      if (hook.section !== "body" && table.numeric.includes(hook.column.index)) hook.cell.styles.halign = "right";
      if (hook.section === "body" && table.boldRows?.includes(hook.row.index)) hook.cell.styles.fontStyle = "bold";
      if (hook.section === "body" && table.shadedRows?.includes(hook.row.index)) hook.cell.styles.fillColor = [220, 227, 255];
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
export function buildHistoryPdf(sheet: Sheet): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();

  // Une ligne de texte, puis on descend. Passe à une nouvelle feuille si le bas est atteint.
  let y = MARGIN + 4;
  const line = (text: string, size: number, bold = false, grey = false) => {
    if (y > height - MARGIN - 10) {
      doc.addPage();
      y = MARGIN + 4;
    }
    doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size).setTextColor(grey ? GREY : 0);
    // Un texte trop long passe à la ligne : on descend d'autant de lignes qu'il en prend.
    const lines: string[] = doc.splitTextToSize(clean(text), width - 2 * MARGIN);
    doc.text(lines, MARGIN, y);
    y += lines.length * size * 0.45;
  };

  // L'en-tête : le nom du magasin, le titre, la période, les filtres ; la date à droite.
  line("DropZone", 16, true);
  line(sheet.title, 12, true);
  line(sheet.subtitle, 9);
  if (sheet.filters) line(`Filtres : ${sheet.filters}`, 9, false, true);
  doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(GREY);
  doc.text(clean(`Imprimé le ${sheet.printedAt}`), width - MARGIN, MARGIN + 4, { align: "right" });
  doc.setDrawColor(0).setLineWidth(0.5).line(MARGIN, y, width - MARGIN, y);
  y += 5;
  for (const note of sheet.notes) line(note, 8, false, true);

  for (const block of sheet.blocks) {
    y += 2;
    if (y > height - MARGIN - BLOCK_START) {
      doc.addPage();
      y = MARGIN + 4;
    }
    line(block.title, 11, true);
    doc.setDrawColor(0).setLineWidth(0.4).line(MARGIN, y - 3, width - MARGIN, y - 3);
    if (block.empty) {
      line(block.empty, 8);
      continue;
    }
    for (const [index, table] of block.tables.entries()) {
      // Le titre du tableau (le catalogue : « iPhone · iPhone 15 »), en gras juste au-dessus.
      if (table.title) line(table.title, 10, true);
      if (table.title) y += 3;
      y = drawTable(doc, table, y) + (table.title ? 14 : 3);
      // Les notes du Bilan juste sous son premier tableau, comme sur la feuille imprimée.
      if (index === 0) for (const note of block.notes) line(note, 8, false, true);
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

// Le téléchargement : `save` donne le fichier au navigateur (sur téléphone, il arrive dans les Téléchargements).
export function downloadHistoryPdf(sheet: Sheet, fileName: string) {
  buildHistoryPdf(sheet).save(fileName);
}
