import JsBarcode from "jsbarcode";
import type { Block, Doc } from "./documents";

// La mise en page d'un document sur un <canvas>, à 8 points par millimètre (la résolution d'une imprimante à tickets).
// Dessiné plutôt qu'écrit en police PDF : un nom en arabe sort juste. Tout en noir : le papier thermique ignore le gris.
const DOTS = 8;
const PAD = 32;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const STYLES = {
  title: { size: 36, weight: 800, center: true },
  center: { size: 24, weight: 400, center: true },
  text: { size: 24, weight: 400, center: false },
  bold: { size: 26, weight: 700, center: false },
  big: { size: 34, weight: 800, center: false },
} as const;

// Coupe un texte en lignes qui tiennent dans `maxWidth`, aux espaces.
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  // Un retour à la ligne écrit dans les réglages (les horaires, par exemple) est gardé.
  if (text.includes("\n")) return text.split("\n").flatMap((part) => wrap(ctx, part, maxWidth));
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = current ? `${current} ${word}` : word;
    if (current && ctx.measureText(next).width > maxWidth) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

// Mesure et dessine : `draw = false` ne fait que calculer la hauteur.
function paint(ctx: CanvasRenderingContext2D, blocks: Block[], width: number, draw: boolean, logo: HTMLCanvasElement | null): number {
  let y = PAD;
  const inner = width - 2 * PAD;
  const write = (text: string, x: number, align: CanvasTextAlign) => {
    ctx.textAlign = align;
    if (draw) ctx.fillText(text, x, y);
  };
  for (const block of blocks) {
    if (block.kind === "signatures") continue;
    if (block.kind === "logo" && logo) {
      const wide = Math.round(inner * 0.8);
      const high = Math.round((wide * logo.height) / logo.width);
      if (draw) ctx.drawImage(logo, (width - wide) / 2, y, wide, high);
      y += high + 8;
      continue;
    }
    if (block.kind === "rule") {
      y += 12;
      if (draw) ctx.fillRect(PAD, y, inner, 2);
      y += 14;
      continue;
    }
    if (block.kind === "barcode") {
      const bars = document.createElement("canvas");
      const code = (module: number) =>
        JsBarcode(bars, block.text, { format: "CODE128", width: module, height: 110, margin: 0, displayValue: false });
      // Chaque barre fait un nombre ENTIER de points d'imprimante (4 au plus, 2 au moins) : réduite d'un facteur quelconque,
      // elle sort avec des traits inégaux que la douchette lit mal.
      code(1);
      code(Math.max(2, Math.min(4, Math.floor(inner / bars.width))));
      // Seule une très longue référence ne tient pas : elle est alors réduite.
      const wide = Math.min(bars.width, inner);
      y += 8;
      if (draw) ctx.drawImage(bars, (width - wide) / 2, y, wide, bars.height);
      y += bars.height;
      continue;
    }
    const style = block.kind === "row" ? STYLES[block.strong ? "bold" : "text"] : STYLES[block.kind === "logo" ? "title" : block.kind];
    ctx.font = `${style.weight} ${style.size}px ${FONT}`;
    const step = Math.round(style.size * 1.35);
    if (block.kind === "row") {
      // Le prix à droite, sur la première ligne ; le libellé passe à la ligne avant de le toucher.
      const lines = wrap(ctx, block.left, inner - ctx.measureText(block.right).width - 24);
      for (const [index, text] of lines.entries()) {
        y += step;
        write(text, PAD, "left");
        if (index === 0) write(block.right, width - PAD, "right");
      }
      continue;
    }
    for (const text of wrap(ctx, block.text, inner)) {
      y += step;
      write(text, style.center ? width / 2 : PAD, style.center ? "center" : "left");
    }
  }
  return y + PAD;
}

const BOX = 200;

// Les cadres à signer : en bas de la page quand elle a une hauteur minimale, sinon à la suite du texte.
function paintSignatures(ctx: CanvasRenderingContext2D, labels: string[], width: number, top: number) {
  const box = (width - PAD * (labels.length + 1)) / labels.length;
  ctx.textAlign = "left";
  ctx.font = `700 22px ${FONT}`;
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = 2;
  labels.forEach((label, index) => {
    const x = PAD + index * (box + PAD);
    ctx.strokeRect(x, top, box, BOX);
    ctx.fillText(label, x + 12, top + 32);
  });
}

// Le logo en noir uni : le papier thermique ne connaît ni les couleurs ni les gris. Chargé une fois ; s'il manque (jamais
// vu sans réseau), le ticket écrit le nom du magasin.
let logo: Promise<HTMLCanvasElement | null> | null = null;

export function loadLogo(): Promise<HTMLCanvasElement | null> {
  logo ??= new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 740;
      canvas.height = 210;
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(null);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      resolve(canvas);
    };
    image.onerror = () => {
      logo = null;
      resolve(null);
    };
    image.src = "/logo-dropzone.svg";
  });
  return logo;
}

export function drawDoc(doc: Doc, mark: HTMLCanvasElement | null = null): HTMLCanvasElement {
  const zoom = doc.zoom ?? 1;
  // La mise en page se fait sur une largeur réduite, puis tout est agrandi : les caractères grandissent avec.
  const width = Math.round((doc.widthMm * DOTS) / zoom);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Le navigateur ne sait pas dessiner le document");
  canvas.width = doc.widthMm * DOTS;
  const signatures = doc.blocks.find((block) => block.kind === "signatures");
  // La hauteur se mesure d'abord : changer la taille d'un canvas efface tout, réglages compris.
  const text = paint(ctx, doc.blocks, width, false, mark) + (signatures ? BOX + PAD : 0);
  const height = Math.max(text, Math.round(((doc.minHeightMm ?? 0) * DOTS) / zoom));
  canvas.height = Math.round(height * zoom);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#000000";
  ctx.scale(zoom, zoom);
  paint(ctx, doc.blocks, width, true, mark);
  if (signatures) paintSignatures(ctx, signatures.labels, width, height - BOX - PAD);
  return canvas;
}

export const heightMm = (canvas: HTMLCanvasElement) => Math.ceil(canvas.height / DOTS);
