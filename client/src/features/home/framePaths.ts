// Le tracé des néons autour d'un bloc (30/12, demande de Mehdi : « bien fait par rapport à la section »). Il est calculé sur la mise en
// page réelle, en pixels depuis le coin de la section : il part du titre, tourne au coin du bloc, descend le long de son bord et sort de
// l'écran ; plus bas un second trait rentre et finit la descente. Chaque trait est doublé d'un parallèle plus court.
// Seul le côté gauche est calculé : le droit est le même, retourné (NeonFrame).
export interface SectionLayout {
  width: number;
  // Le titre entre ses deux traits dégradés : le bord gauche et la hauteur du trait, et le haut du texte. Sans titre centré (connexion,
  // commande), les néons passent juste au-dessus du bloc.
  title: { left: number; y: number; top: number } | null;
  // Le bloc de la section : onglets, cartes, carrousel, questions.
  box: { left: number; top: number; bottom: number };
}

const GAP = 26;
// Deux parallèles à 45° : ce qu'il faut retirer pour garder le même écart sur la diagonale.
const SHIFT = GAP * (Math.SQRT2 - 1);
const OUT = -20;
// En dessous, pas de place entre le bord de l'écran et le bloc : les néons encadrent le titre seul.
const MIN_MARGIN = 72;
// Le long d'un très grand bloc (les conditions de vente), les traits sortent et rentrent tous les 900 px environ.
const STRETCH = 900;
// Sans titre sur téléphone : la place qu'il faut au-dessus du bloc, en-tête compris.
const ROOM_ABOVE = 150;

// `right` et `bottom` : jusqu'où va le dessin. Les calques de lumière s'arrêtent là, au lieu de couvrir toute la section.
export function framePaths({ width, title, box }: SectionLayout): { paths: string[]; right: number; bottom: number } | null {
  if (box.left < MIN_MARGIN) {
    if (!title && box.top < ROOM_ABOVE) return null;
    // Le même cadre, autour du titre seul : il s'arrête au-dessus des cartes. Tablette : il part du titre, comme sur PC. Téléphone : le
    // titre prend toute la largeur, il passe au-dessus.
    const beside = title !== null && title.left > 120;
    const gap = beside ? 20 : 13;
    const shift = gap * (Math.SQRT2 - 1);
    const y = !title ? box.top - 60 : beside ? title.y : title.top - 16;
    const start = beside ? title.left - 16 : width * 0.38;
    const lane = gap + 10;
    const end = box.top - 14;
    const corner = Math.min(beside ? 48 : 34, end - y - 12);
    const paths = [
      `M${start} ${y}H${lane + corner}L${lane} ${y + corner}V${end}`,
      `M${start - (start - lane - corner) * 0.4} ${y - gap}H${lane + corner - shift}L${lane - gap} ${y + corner - shift}V${end - (end - y - corner) * 0.35}`,
    ];
    return { paths, right: start, bottom: end };
  }

  // Un bloc juste sous l'en-tête, sans titre centré (la commande) : les traits le longent, sans tourner au-dessus.
  const crowned = title !== null || box.top >= ROOM_ABOVE;
  const y = title ? title.y : box.top - 34;
  // Un titre presque aussi large que le bloc : les traits s'écartent, pour garder leur virage avant lui.
  const lane = Math.max(16, Math.min(box.left - 44, title ? title.left - 140 : Infinity));
  const outer = lane - GAP;
  const corner = Math.min(80, box.top - y + 16);
  const start = title ? Math.max(title.left - 20, lane + corner) : lane + corner + 160;
  const top = crowned ? y + corner : box.top;
  // Un bloc bas (mot de passe oublié) : pas la place de sortir et de revenir, les traits descendent d'une seule pièce.
  const turns = box.bottom - top < 250 ? 0 : Math.max(1, Math.floor((box.bottom - top) / STRETCH));
  const step = (box.bottom - top) / (turns + 1);
  // Dans un bloc bas (les catégories), les virages sont plus courts : le second trait garde de quoi descendre.
  const exit = Math.min(lane - OUT, 60, step - 104);

  let inner = crowned ? `M${start} ${y}H${lane + corner}L${lane} ${top}` : `M${lane} ${top}`;
  let outside = !crowned ? `M${outer} ${top + 40}` : `M${start - (start - lane - corner) * 0.4} ${y - GAP}H${lane + corner - SHIFT}L${outer} ${top - SHIFT}`;
  const paths: string[] = [];
  for (let turn = 1; turn <= turns; turn++) {
    const middle = top + step * turn;
    const leave = middle - 20 - exit;
    const enter = middle + 24;
    paths.push(
      `${inner}V${leave}L${lane - exit} ${leave + exit}H${OUT}`,
      `${outside}V${leave - SHIFT}L${lane - exit - SHIFT} ${leave + exit - GAP}H${OUT}`,
    );
    inner = `M${OUT} ${enter}H${lane - exit}L${lane} ${enter + exit}`;
    outside = `M${OUT} ${enter + GAP}H${lane - exit - SHIFT}L${outer} ${enter + exit + SHIFT}`;
  }
  paths.push(`${inner}V${box.bottom - 8}`, `${outside}V${box.bottom - 48}`);
  return { paths, right: crowned ? start : lane, bottom: box.bottom - 8 };
}
