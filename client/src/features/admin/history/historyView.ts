import { periodLabel, periodRange, shiftPeriod } from "@/lib/period";
import type { HistoryChannelType } from "@/features/admin/api/historyApi";

// La vue de la page Statistiques, qui a repris l'Historique (16/12) : quelle période, autour de quel jour, quel type de
// commande. Elle vit dans l'adresse (`?p=month&d=2026-11-14&type=pickup`) : recharger la page
// ou revenir en arrière retrouve la même vue, et un lien peut la partager.

// « week » : les 7 jours qui finissent à `anchor`. « custom » : de `from` à `anchor`.
export type ViewKind = "day" | "week" | "month" | "year" | "custom";
export type HistoryView = { kind: ViewKind; anchor: string; from?: string; type: HistoryChannelType | undefined };

const KINDS: ViewKind[] = ["day", "week", "month", "year", "custom"];
export const TYPES: HistoryChannelType[] = ["delivery", "pickup", "in_store", "exchange", "repair"];

// Un vrai jour « AAAA-MM-JJ » : « 2026-02-30 » a le bon format mais n'existe pas.
// « 2026-13-01 » a le bon format mais donne une date invalide, dont `toISOString()` lève une
// erreur : on teste d'abord que la date existe.
function isRealDay(value: string | null): value is string {
  if (value === null || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// Une adresse truquée ou périmée ne casse pas la page : on retombe sur le mois en cours.
export function parseHistoryView(params: { get(name: string): string | null }, today: string): HistoryView {
  const kind = params.get("p");
  const anchor = params.get("d");
  const type = params.get("type");
  const view: HistoryView = {
    kind: KINDS.includes(kind as ViewKind) ? (kind as ViewKind) : "month",
    // Jamais après aujourd'hui (16/12) : une période dans le futur cachait les deux moyens d'y revenir.
    anchor: isRealDay(anchor) && anchor <= today ? anchor : today,
    type: TYPES.includes(type as HistoryChannelType) ? (type as HistoryChannelType) : undefined,
  };
  const from = params.get("f");
  if (view.kind === "custom") view.from = isRealDay(from) && from <= today ? from : view.anchor;
  return view;
}

// Les mots de la carte « Ventes » et de la carte « Bénéfice » : sous l'onglet Réparations, une réparation compte le
// jour de son Rendu et son bénéfice est le prix payé moins ce que les pièces ont coûté.
export function summaryWords(type: HistoryView["type"]): { salesTitle: string; salesNote: string; profitNote: string } {
  if (type === "repair") {
    return {
      salesTitle: "Réparations rendues",
      salesNote: "Une réparation compte le jour de son Rendu.",
      profitNote: "Prix payé moins le coût des pièces (négatif sous garantie).",
    };
  }
  return {
    salesTitle: "Ventes",
    salesNote: "Une vente compte le jour de son premier paiement.",
    profitNote: "Cadeaux compris, frais de livraison exclus.",
  };
}

export function historyHref(view: HistoryView): string {
  const search = new URLSearchParams({ p: view.kind, d: view.anchor });
  if (view.kind === "custom" && view.from) search.set("f", view.from);
  if (view.type) search.set("type", view.type);
  return `/admin/statistiques?${search}`;
}

const DAY = 24 * 60 * 60 * 1000;
const time = (day: string) => Date.parse(`${day}T00:00:00Z`);
const addDays = (day: string, days: number) => new Date(time(day) + days * DAY).toISOString().slice(0, 10);

// De quel jour à quel jour (inclus). Des dates libres saisies à l'envers sont remises dans l'ordre.
export function viewRange(view: HistoryView): { from: string; to: string } {
  if (view.kind === "week") return { from: addDays(view.anchor, -6), to: view.anchor };
  if (view.kind === "custom") {
    const from = view.from ?? view.anchor;
    return from <= view.anchor ? { from, to: view.anchor } : { from: view.anchor, to: from };
  }
  return periodRange(view.kind, view.anchor);
}

// La période d'avant (−1) ou d'après (+1), de même durée.
export function shiftView(view: HistoryView, step: -1 | 1): HistoryView {
  if (view.kind === "week") return { ...view, anchor: addDays(view.anchor, 7 * step) };
  if (view.kind === "custom") {
    const { from, to } = viewRange(view);
    const length = (time(to) - time(from)) / DAY + 1;
    return { ...view, from: addDays(from, length * step), anchor: addDays(to, length * step) };
  }
  return { ...view, anchor: shiftPeriod(view.kind, view.anchor, step) };
}

const short = (day: string) => day.split("-").reverse().join("/");

// Le nom de la période en mots de tous les jours (16/12) : « Aujourd'hui », « Hier », « Ce mois-ci »… avec la date exacte
// en dessous. Une autre période garde son nom (« Lundi 14 décembre 2026 »), sans rien en dessous.
export function friendlyTitle(view: HistoryView, today: string): { title: string; detail: string | null } {
  const exact = viewTitle(view);
  if (view.kind === "day" && view.anchor === today) return { title: "Aujourd'hui", detail: exact };
  if (view.kind === "day" && addDays(view.anchor, 1) === today) return { title: "Hier", detail: exact };
  if (view.kind === "week" && view.anchor === today) return { title: "Les 7 derniers jours", detail: exact };
  if (view.kind === "month" && view.anchor.slice(0, 7) === today.slice(0, 7)) return { title: "Ce mois-ci", detail: exact };
  if (view.kind === "year" && view.anchor.slice(0, 4) === today.slice(0, 4)) return { title: "Cette année", detail: exact };
  return { title: exact, detail: null };
}

// La période contient déjà aujourd'hui : la flèche « suivante » mènerait dans le futur, elle est désactivée.
export const reachesToday = (view: HistoryView, today: string): boolean => viewRange(view).to >= today;

// La comparaison, en clair : « par rapport à hier », « par rapport à novembre 2026 »…
export function compareText(view: HistoryView, today: string): string {
  const previous = shiftView(view, -1);
  if (view.kind === "day") return view.anchor === today ? "par rapport à hier" : "par rapport à la veille";
  if (view.kind === "week" || view.kind === "custom") return "par rapport à la période d'avant";
  return `par rapport à ${viewTitle(previous).toLowerCase()}`;
}

export function viewTitle(view: HistoryView): string {
  if (view.kind === "week" || view.kind === "custom") {
    const { from, to } = viewRange(view);
    return from === to ? short(from) : `Du ${short(from)} au ${short(to)}`;
  }
  return periodLabel(view.kind, view.anchor);
}
