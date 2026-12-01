// Le tracé de la barre du bas (01/12), en vecteur : un rectangle aux deux coins du haut arrondis, percé d'une encoche ronde
// sur son bord du haut, avec un congé (arrondi) de chaque côté de l'encoche. Des arcs exacts, donc des bords nets à toutes
// les densités d'écran, et l'encoche reste concentrique au rond.
//
// L'encoche est un cercle de rayon `radius` centré sur le bord du haut, en x = cx. Chaque congé est un petit cercle de rayon
// `fillet`, tangent au bord du haut et à l'encoche : son centre est à (cx ∓ dx, fillet), avec dx² + fillet² = (radius + fillet)².
export type NotchShape = {
  width: number;
  height: number;
  // Le centre de l'encoche sur le bord du haut.
  cx: number;
  // 0 (pas d'encoche) à 1 (encoche complète) : sert à la faire apparaître et disparaître.
  open: number;
  radius: number;
  fillet: number;
  // Le rayon des deux coins du haut.
  corner: number;
};

const round = (value: number) => Math.round(value * 100) / 100;

export function notchPath({ width, height, cx, open, radius, fillet, corner }: NotchShape): string {
  const r = radius * open;
  const f = fillet * open;
  const top = `M0 ${height} V${corner} A${corner} ${corner} 0 0 1 ${corner} 0`;
  const end = `H${width - corner} A${corner} ${corner} 0 0 1 ${width} ${corner} V${height} Z`;
  if (r < 0.5) {
    return `${top} ${end}`;
  }
  const dx = Math.sqrt((r + f) ** 2 - f ** 2);
  // Le point où le congé quitte le bord du haut, et celui où il rejoint l'encoche (le même, à gauche et à droite).
  const leftTop = cx - dx;
  const rightTop = cx + dx;
  const touchX = f * dx / (r + f);
  const touchY = f - (f * f) / (r + f);
  const leftTouch = [cx - dx + touchX, touchY];
  const rightTouch = [cx + dx - touchX, touchY];
  return [
    top,
    `H${round(leftTop)}`,
    // Le congé de gauche : du bord du haut vers l'encoche, dans le sens des aiguilles d'une montre.
    `A${round(f)} ${round(f)} 0 0 1 ${round(leftTouch[0])} ${round(leftTouch[1])}`,
    // L'encoche : de gauche à droite en passant par le bas, dans le sens inverse.
    `A${round(r)} ${round(r)} 0 0 0 ${round(rightTouch[0])} ${round(rightTouch[1])}`,
    // Le congé de droite : de l'encoche vers le bord du haut.
    `A${round(f)} ${round(f)} 0 0 1 ${round(rightTop)} 0`,
    end,
  ].join(" ");
}
