// La couleur de la jauge de batterie (30/11, demande de Mehdi) : de 90 à 100 %, vert foncé ; de 80 à 89 %, vert ; le jaune n'apparaît
// QUE sous 80 %. Une seule règle, partout où la batterie s'affiche (BatteryGauge). Le chiffre reste écrit à côté : la couleur ne porte
// jamais l'information seule.
export type BatteryTone = "deep-green" | "green" | "yellow";

export function batteryTone(value: number): BatteryTone {
  if (value >= 90) return "deep-green";
  if (value >= 80) return "green";
  return "yellow";
}

// La classe de remplissage de chaque teinte (les noms de classes sont écrits en entier : Tailwind ne devine pas `bg-${x}`).
export const BATTERY_FILL: Record<BatteryTone, string> = {
  "deep-green": "bg-green-deep",
  green: "bg-green",
  yellow: "bg-yellow",
};
