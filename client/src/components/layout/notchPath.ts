// Le tracé de la barre du bas (01/12, refait le 02/12), en vecteur : un rectangle aux deux coins du haut arrondis, creusé d'une
// encoche ronde dans son bord du haut, avec un congé (une épaule arrondie) de chaque côté. Des arcs exacts, donc des bords
// nets à toutes les densités d'écran, et l'encoche reste concentrique au disque.
//
// L'encoche est un cercle de rayon `radius` dont le centre est à `depth` pixels SOUS le bord du haut (le disque y est posé un
// peu enfoncé, comme sur la maquette, au lieu d'être à moitié dehors). Chaque congé est un cercle de rayon f, tangent au bord
// du haut et extérieur à l'encoche : son centre est à (cx ∓ dx, f), à une distance radius + f du centre de l'encoche, donc
//   dx² = (radius + f)² − (f − depth)² = radius² − depth² + 2·f·(radius + depth).
export type NotchShape = {
  width: number;
  height: number;
  // Le centre de l'encoche, en x.
  cx: number;
  // 0 (pas d'encoche) à 1 (encoche complète) : sert à la faire apparaître et disparaître.
  open: number;
  radius: number;
  // De combien le centre de l'encoche est sous le bord du haut.
  depth: number;
  // Le rayon des épaules, au plus : près d'un bout de la barre, l'épaule de ce côté se resserre pour ne pas mordre sur le coin.
  fillet: number;
  // Le rayon des deux coins du haut, au plus.
  corner: number;
  // L'épaule ne descend jamais sous ce rayon (sinon elle ferait un angle vif) : quand la place manque vraiment, c'est le coin
  // de ce côté qui se resserre à son tour.
  minFillet?: number;
};

const round = (value: number) => Math.round(value * 100) / 100;

// L'écart horizontal entre le centre de l'encoche et le point où l'épaule quitte le bord du haut.
const reach = (r: number, depth: number, f: number) => Math.sqrt(Math.max(r * r - depth * depth + 2 * f * (r + depth), 0));

// La plus grande épaule (au plus `max`) qui tient dans `room` pixels : l'inverse de `reach`, en une formule.
export function filletFor(room: number, r: number, depth: number, max: number): number {
  if (reach(r, depth, max) <= room) return max;
  return Math.min(max, Math.max(0, (room * room - r * r + depth * depth) / (2 * (r + depth))));
}

export function notchPath({ width, height, cx, open, radius, depth, fillet, corner, minFillet = 8 }: NotchShape): string {
  const r = radius * open;
  const d = depth * open;
  const corners = (left: number, right: number) => ({
    top: `M0 ${height} V${round(left)} A${round(left)} ${round(left)} 0 0 1 ${round(left)} 0`,
    end: `H${round(width - right)} A${round(right)} ${round(right)} 0 0 1 ${width} ${round(right)} V${height} Z`,
  });
  if (r < 0.5) {
    const { top, end } = corners(corner, corner);
    return `${top} ${end}`;
  }
  // Chaque épaule a sa taille : pleine au milieu de la barre, resserrée près d'un coin (1 px de marge avec le coin), jamais
  // sous `minFillet`. Si même cette petite épaule ne tient pas, le coin de ce côté rapetisse pour lui laisser la place.
  const floor = Math.min(minFillet, fillet) * open;
  const fl = Math.max(filletFor(cx - corner - 1, r, d, fillet * open), floor);
  const fr = Math.max(filletFor(width - corner - 1 - cx, r, d, fillet * open), floor);
  const dl = reach(r, d, fl);
  const dr = reach(r, d, fr);
  const { top, end } = corners(
    Math.min(corner, Math.max(cx - dl - 1, 0)),
    Math.min(corner, Math.max(width - cx - dr - 1, 0)),
  );
  // Le point où chaque épaule rejoint l'encoche : sur la droite qui relie le centre de l'épaule au centre de l'encoche.
  const leftTouch = [cx - dl + (fl * dl) / (r + fl), fl + (fl * (d - fl)) / (r + fl)];
  const rightTouch = [cx + dr - (fr * dr) / (r + fr), fr + (fr * (d - fr)) / (r + fr)];
  // L'arc de l'encoche passe par le bas : il fait plus d'un demi-tour si les points de jonction sont au-dessus de son centre.
  const large = (leftTouch[1] + rightTouch[1]) / 2 < d ? 1 : 0;
  return [
    top,
    `H${round(cx - dl)}`,
    // L'épaule de gauche : du bord du haut vers l'encoche, dans le sens des aiguilles d'une montre.
    `A${round(fl)} ${round(fl)} 0 0 1 ${round(leftTouch[0])} ${round(leftTouch[1])}`,
    // L'encoche : de gauche à droite en passant par le bas, dans le sens inverse.
    `A${round(r)} ${round(r)} 0 ${large} 0 ${round(rightTouch[0])} ${round(rightTouch[1])}`,
    // L'épaule de droite : de l'encoche vers le bord du haut.
    `A${round(fr)} ${round(fr)} 0 0 1 ${round(cx + dr)} 0`,
    end,
  ].join(" ");
}
