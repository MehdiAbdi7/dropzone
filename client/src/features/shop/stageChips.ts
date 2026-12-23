// Les noms de modèles sur la grande affiche d'un téléphone (SeriesStage) : comme sur ordinateur, sous le titre et à gauche du
// bouton, mais sur une seule ligne et six noms au plus (23/12, demande de Mehdi). C'est la taille du texte qui s'adapte :
// `width` est la longueur de la ligne en « em », estimée d'après le nombre de lettres, et `.stage-chips` (series-stage.css)
// en tire la taille qui la fait tenir. Rien n'est mesuré : même résultat sur le serveur et dans le navigateur.
const MOST = 6;
// Au-delà, le texte deviendrait trop petit pour être lu : on raccourcit les noms, puis on en montre moins.
const LONGEST = 42;
const LETTER = 0.52;
const SIDES = 1;
const GAP = 0.3;

function widthOf(chips: string[]) {
  return chips.reduce((sum, chip) => sum + chip.length * LETTER + SIDES, (chips.length - 1) * GAP);
}

// Les `shown` premiers noms, puis le compte des autres.
function firstOf(models: string[], shown: number) {
  return shown < models.length ? [...models.slice(0, shown), `+ ${models.length - shown}`] : models;
}

export function phoneChips(series: string, models: string[]) {
  let chips = firstOf(models, MOST);
  if (widthOf(chips) > LONGEST) {
    // Le nom de la série, déjà écrit en grand, n'est plus répété (« ThinkPad T14 Gen 2 » : « T14 Gen 2 »).
    const short = models.map((model) => (model.startsWith(`${series} `) ? model.slice(series.length + 1) : model));
    let shown = MOST;
    do chips = firstOf(short, shown--);
    while (shown > 0 && widthOf(chips) > LONGEST);
  }
  return { chips, width: widthOf(chips) };
}
