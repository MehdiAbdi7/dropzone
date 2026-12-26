// Une rangée de choix trop longue pour sa place, qui défile de côté (25/12, demande de Mehdi). Sans React.
type Row = Pick<HTMLElement, "scrollLeft" | "scrollWidth" | "clientWidth">;

// De quel côté il en reste : « start », « end », les deux, ou rien quand tout tient.
export function hiddenSides({ scrollLeft, scrollWidth, clientWidth }: Row): string {
  const last = scrollWidth - clientWidth;
  // À un pixel près : un écran zoomé s'arrête entre deux.
  return [scrollLeft > 1 && last > 1 ? "start" : "", scrollLeft < last - 1 ? "end" : ""].filter(Boolean).join(" ");
}

// Où faire défiler pour que la puce choisie soit au milieu. Le navigateur s'arrête de lui-même aux deux bouts.
export const centeredAt = (chosen: { left: number; width: number }, row: { left: number; width: number }) => chosen.left - row.left - (row.width - chosen.width) / 2;
