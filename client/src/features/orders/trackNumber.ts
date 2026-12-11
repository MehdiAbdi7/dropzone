// Le numéro d'une commande « 061226-01 » (le jour JJMMAA, puis le numéro du jour) et d'une réparation « R-061226-01 » : le champ
// du suivi (12/12) le coupe en deux cases autour d'un tiret écrit d'avance, que le client ne tape jamais.
export const DAY_LENGTH = 6;
export const DAILY_LENGTH = 4;

const digitsOf = (text: string) => text.replace(/\D/g, "");

// Ce que le client a tapé ou collé dans UNE case, rendu en deux morceaux : « R-061226-01 » collé dans la case du jour remplit
// les deux cases, et un jour trop long déborde dans la case du numéro du jour.
export function splitTrackNumber(text: string, keepRest = ""): { day: string; rest: string } {
  const body = text.replace(/^\s*r[-\s]?/i, "");
  const [first = "", ...others] = body.split(/[-\s]+/);
  const day = digitsOf(first);
  if (others.length > 0) {
    return { day: day.slice(0, DAY_LENGTH), rest: digitsOf(others.join("")).slice(0, DAILY_LENGTH) };
  }
  return { day: day.slice(0, DAY_LENGTH), rest: (digitsOf(day.slice(DAY_LENGTH)) + keepRest).slice(0, DAILY_LENGTH) };
}

// Le numéro tel qu'on l'envoie : « 061226-01 ». Sans numéro du jour, le jour seul (un ancien « 1003 » reste accepté).
export const joinTrackNumber = (day: string, rest: string): string => (rest ? `${day}-${rest}` : day);

// Le jour est écrit en entier (6 chiffres) : le curseur peut passer à la case suivante.
export const dayIsComplete = (day: string): boolean => day.length >= DAY_LENGTH;
