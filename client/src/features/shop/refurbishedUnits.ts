// Le nom d'un appareil d'occasion dans la liste déroulante du choix (29/11, remarque de Mehdi) : seulement « Occasion 1 », « Occasion 2 »…
// dans l'ordre du prix, sans détail dans le nom. Tout le détail (stockage, état, batterie, pièces, prix) est sur la fiche de l'appareil
// choisi. `rank` part de 0 (le moins cher).
export function occasionName(rank: number): string {
  return `Occasion ${rank + 1}`;
}
