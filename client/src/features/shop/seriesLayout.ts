// Combien de mini-affiches par ligne sous (téléphone, tablette) ou à côté (ordinateur) de la grande affiche, pour que toutes
// les séries tiennent à l'écran à l'arrivée. `left` : les places libres à la fin, que prend la case « Besoin d'aide ? ».
function grid(count: number, cols: number) {
  const rows = Math.ceil(count / cols);
  return { cols, rows, left: rows * cols - count };
}

// Une ou deux séries sous la grande affiche : la case d'aide prend toute une ligne, le conteneur ne reste pas à moitié vide.
function below(count: number, cols: number) {
  return count <= 2 ? { cols: count, rows: 2, left: count } : grid(count, cols);
}

export function seriesLayout(count: number) {
  return {
    phone: below(count, count <= 6 ? 2 : 3),
    tablet: below(count, count <= 4 ? 2 : count <= 9 ? 3 : 4),
    desktop: grid(count, count <= 6 ? 1 : 2),
  };
}
