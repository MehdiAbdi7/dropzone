// La douchette (11/12) : elle se comporte comme un clavier qui tape le code très vite puis « Entrée » (ou « Tab », selon
// son réglage). On reconnaît un scan à cette vitesse, sans demander au vendeur de cliquer dans un champ.
const MAX_GAP_MS = 50;
const MIN_LENGTH = 4;

export type Scan = { typed: string; physical: string; last: number };
export const NO_SCAN: Scan = { typed: "", physical: "", last: 0 };

// La touche à sa place sur un clavier américain (le réglage d'usine d'une douchette), quel que soit le clavier de
// l'ordinateur : sur un clavier français, « 1 » arrive comme « & » et « A » comme « Q ».
function usKey(code: string): string {
  if (code === "Minus" || code === "NumpadSubtract") return "-";
  return /^(?:Key|Digit|Numpad)([A-Z0-9])$/.exec(code)?.[1] ?? "";
}

// Une touche de plus. `codes` : les lectures possibles du code, quand cette touche le termine. La première est ce que
// l'ordinateur a écrit (douchette réglée comme lui), la seconde ce que donne un réglage américain.
export function scanKey(scan: Scan, key: string, code: string, time: number): { scan: Scan; codes?: string[] } {
  const fast = time - scan.last <= MAX_GAP_MS;
  if (key === "Enter" || key === "Tab") {
    if (!fast || scan.physical.length < MIN_LENGTH) return { scan: NO_SCAN };
    return { scan: NO_SCAN, codes: [...new Set([scan.typed, scan.physical])] };
  }
  // Majuscule, Alt… : ces touches n'écrivent rien.
  if (key.length !== 1) return { scan };
  const physical = usKey(code);
  const typed = /^[A-Za-z0-9-]$/.test(key) ? key : physical;
  const kept = fast ? scan : NO_SCAN;
  return { scan: { typed: kept.typed + typed, physical: kept.physical + physical, last: time } };
}
