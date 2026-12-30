// Le tracé des néons d'une section de l'accueil (30/12, demande de Mehdi : « bien fait par rapport à la section »). Il est calculé sur la
// mise en page réelle, en pixels depuis le coin de la section : il part du titre, tourne au coin du bloc, descend le long de son bord et
// sort de l'écran ; plus bas un second trait rentre et finit la descente. Chaque trait est doublé d'un parallèle plus court.
// Seul le côté gauche est calculé : le droit est le même, retourné (NeonFrame).
export interface SectionLayout {
  width: number;
  // Le petit trait dégradé à gauche du titre : son bord gauche et sa hauteur. `titleTop` : le haut du titre.
  titleLeft: number;
  titleY: number;
  titleTop: number;
  // Le bloc de la section : onglets, cartes, carrousel, questions.
  box: { left: number; top: number; bottom: number };
}

const GAP = 26;
// Deux parallèles à 45° : ce qu'il faut retirer pour garder le même écart sur la diagonale.
const SHIFT = GAP * (Math.SQRT2 - 1);
const OUT = -20;
// En dessous, pas de place entre le bord de l'écran et le bloc : les néons encadrent le titre seul.
const MIN_MARGIN = 72;

// `right` et `bottom` : jusqu'où va le dessin. Les calques de lumière s'arrêtent là, au lieu de couvrir toute la section.
export function framePaths({ width, titleLeft, titleY, titleTop, box }: SectionLayout): { paths: string[]; right: number; bottom: number } {
  if (box.left < MIN_MARGIN) {
    // Le même cadre, autour du titre seul : il s'arrête au-dessus des cartes. Tablette : il part du titre, comme sur PC. Téléphone : le
    // titre prend toute la largeur, il passe au-dessus.
    const beside = titleLeft > 120;
    const gap = beside ? 20 : 13;
    const shift = gap * (Math.SQRT2 - 1);
    const y = beside ? titleY : titleTop - 16;
    const start = beside ? titleLeft - 16 : width * 0.38;
    const lane = gap + 10;
    const end = box.top - 14;
    const corner = Math.min(beside ? 48 : 34, end - y - 12);
    const paths = [
      `M${start} ${y}H${lane + corner}L${lane} ${y + corner}V${end}`,
      `M${start - (start - lane - corner) * 0.4} ${y - gap}H${lane + corner - shift}L${lane - gap} ${y + corner - shift}V${end - (end - y - corner) * 0.35}`,
    ];
    return { paths, right: start, bottom: end };
  }

  const lane = box.left - 44;
  const outer = lane - GAP;
  const corner = Math.min(80, box.top - titleY + 16);
  const start = Math.max(titleLeft - 20, lane + corner);
  const top = titleY + corner;
  const middle = (top + box.bottom) / 2;
  const enter = middle + 24;
  // Dans un bloc bas (les catégories), les virages sont plus courts : le second trait garde de quoi descendre.
  const exit = Math.min(lane - OUT, 60, box.bottom - enter - 80);
  const leave = middle - 20 - exit;
  const paths = [
    `M${start} ${titleY}H${lane + corner}L${lane} ${top}V${leave}L${lane - exit} ${leave + exit}H${OUT}`,
    `M${start - (start - lane - corner) * 0.4} ${titleY - GAP}H${lane + corner - SHIFT}L${outer} ${top - SHIFT}V${leave - SHIFT}L${lane - exit - SHIFT} ${leave + exit - GAP}H${OUT}`,
    `M${OUT} ${enter}H${lane - exit}L${lane} ${enter + exit}V${box.bottom - 8}`,
    `M${OUT} ${enter + GAP}H${lane - exit - SHIFT}L${outer} ${enter + exit + SHIFT}V${box.bottom - 48}`,
  ];
  return { paths, right: start, bottom: box.bottom - 8 };
}
