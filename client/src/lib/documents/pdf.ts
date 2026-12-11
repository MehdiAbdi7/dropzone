import type { Doc } from "./documents";
import { drawDoc, heightMm, loadLogo } from "./draw";

// Le téléchargement : un PDF d'une page à la taille exacte du document. jsPDF n'est chargé qu'à la demande.
export async function downloadDoc(doc: Doc): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const canvas = drawDoc(doc, await loadLogo());
  const size: [number, number] = [doc.widthMm, heightMm(canvas)];
  const pdf = new jsPDF({ unit: "mm", format: size, orientation: size[1] >= size[0] ? "portrait" : "landscape" });
  // « FAST » compresse l'image : sans lui, le fichier pèse plus d'un mégaoctet.
  pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, ...size, undefined, "FAST");
  pdf.save(`${doc.fileName}.pdf`);
}

// Appelé avec du réseau, pour que le téléchargement marche aussi sans.
export const warmPdf = () => import("jspdf");
