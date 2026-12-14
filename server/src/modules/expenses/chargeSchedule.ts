// Les calculs des charges fixes (14/12), sans base de données. Les jours sont des textes « AAAA-MM-JJ ».
//  - l'échéancier : une première échéance, puis une tous les N mois ;
//  - la répartition : un paiement qui couvre N mois compte pour 1/N dans chacun d'eux (le résultat du mois), même si
//    l'argent est sorti d'un coup.

const DAY = 86_400_000;
const utc = (day: string) => new Date(`${day}T00:00:00Z`);

export const monthsOf = (every: number, unit: "month" | "year"): number => (unit === "year" ? every * 12 : every);

// Le même jour `months` mois plus tard, ramené à la fin du mois s'il n'existe pas (31 janvier + 1 mois = 28 février).
export function addMonths(day: string, months: number): string {
  const date = utc(day);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, Math.min(date.getUTCDate(), lastDay))).toISOString().slice(0, 10);
}

// La première échéance pas encore payée. Chaque échéance se calcule depuis la première : un 31 ne glisse pas vers le 28.
export function nextDue(start: string, months: number, paid: Set<string>): string {
  let rank = 0;
  while (paid.has(addMonths(start, rank * months))) rank += 1;
  return addMonths(start, rank * months);
}

export function isDueDate(start: string, months: number, day: string): boolean {
  if (day < start) return false;
  let due = start;
  for (let rank = 1; due < day; rank += 1) due = addMonths(start, rank * months);
  return due === day;
}

// La part d'un paiement qui revient à la période `from`..`to` (jours inclus) : il couvre `months` mois à partir du mois de
// son échéance, à parts égales ; un mois pris en partie (vue Jour ou Semaine) compte au nombre de jours.
export function shareInRange(amount: number, due: string, months: number, from: string, to: string): number {
  const firstOfMonth = `${due.slice(0, 7)}-01`;
  let share = 0;
  for (let rank = 0; rank < months; rank += 1) {
    const start = utc(addMonths(firstOfMonth, rank)).getTime();
    const next = utc(addMonths(firstOfMonth, rank + 1)).getTime();
    const overlap = Math.min(next, utc(to).getTime() + DAY) - Math.max(start, utc(from).getTime());
    if (overlap > 0) share += (amount / months) * (overlap / (next - start));
  }
  return Math.round(share);
}
