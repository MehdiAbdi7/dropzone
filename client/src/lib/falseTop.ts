// Le haut d'une page coupé dans Instagram sur iPhone (01/01, vidéo de Mehdi) : leur navigateur se trompe de marge, et la page ne remonte
// plus jusqu'en haut. On tire, le haut apparaît, puis la page revient seule environ 62 px trop bas, sous l'en-tête.
//
// Ce retour trahit le défaut : le doigt tirait vers le bas, et la page est repartie dans l'autre sens sans lui. Un vrai défilement garde
// le sens du doigt. On rend alors la même hauteur vide au-dessus de la page : ce qui reste caché est ce vide, plus le contenu.

// Le défaut mesuré fait la hauteur de l'encoche, 62 px ; au-delà de 130, c'est un autre mouvement.
const LEAST = 20;
const MOST = 130;

// `pulledDown` : le dernier mouvement du doigt allait vers le bas. `lowest` : la position la plus haute atteinte après l'avoir levé.
// `rest` : là où la page s'est arrêtée. `space` : ce qu'on a déjà rendu. Renvoie la hauteur à rendre.
export function topSpace({ pulledDown, lowest, rest, space }: { pulledDown: boolean; lowest: number; rest: number; space: number }): number {
  // La page est arrivée plus haut que le vide : la marge est redevenue juste, il ne sert plus.
  if (space > 0 && rest < space - 8) return 0;
  const bounced = pulledDown && rest - lowest >= 8;
  return bounced && rest >= LEAST && rest <= MOST ? Math.round(rest) : space;
}
