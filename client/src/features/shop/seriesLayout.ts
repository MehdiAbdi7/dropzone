// Combien de mini-affiches par ligne sous (téléphone, tablette) ou à côté (ordinateur) de la grande affiche, pour que toutes
// les séries tiennent à l'écran à l'arrivée. `left` : les places libres à la fin, que prend la case « Besoin d'aide ? ».
function grid(count: number, cols: number) {
  const rows = Math.ceil(count / cols);
  return { cols, rows, left: rows * cols - count };
}

export function seriesLayout(count: number) {
  return {
    phone: grid(count, count === 2 || count === 4 ? 2 : 3),
    tablet: grid(count, Math.max(4, count <= 6 ? count : Math.ceil(count / 2))),
    desktop: grid(count, count <= 6 ? 1 : 2),
  };
}
