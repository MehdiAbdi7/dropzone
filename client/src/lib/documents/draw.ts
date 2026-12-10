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
function paint(ctx: CanvasRenderingContext2D, blocks: Block[], width: number, draw: boolean): number {
  let y = PAD;
  const inner = width - 2 * PAD;
  const write = (text: string, x: number, align: CanvasTextAlign) => {
    ctx.textAlign = align;
    if (draw) ctx.fillText(text, x, y);
  };
  for (const block of blocks) {
    if (block.kind === "rule") {
      y += 12;
      if (draw) ctx.fillRect(PAD, y, inner, 2);
      y += 14;
      continue;
    }
    const style = block.kind === "row" ? STYLES[block.strong ? "bold" : "text"] : STYLES[block.kind];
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

export function drawDoc(doc: Doc): HTMLCanvasElement {
  const width = doc.widthMm * DOTS;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Le navigateur ne sait pas dessiner le document");
  canvas.width = width;
  // La hauteur se mesure d'abord : changer la taille d'un canvas efface tout, réglages compris.
  canvas.height = paint(ctx, doc.blocks, width, false);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#000000";
  paint(ctx, doc.blocks, width, true);
  return canvas;
}

export const heightMm = (canvas: HTMLCanvasElement) => Math.ceil(canvas.height / DOTS);
