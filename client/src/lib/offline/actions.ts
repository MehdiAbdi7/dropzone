// Les gestes faits sans réseau sur ce qui existe déjà (10/12) : étapes, pièces, encaissements, caisse. Partie sans
// navigateur : lesquels se mettent en file, comment on les nomme, et comment on désigne une fiche créée hors ligne.
// Supprimer, remplacer sous garantie et modifier une commande restent en ligne : trop de conséquences à rejouer.

const ID = "-?[0-9]+";
const ACTIONS: [string, RegExp][] = [
  ["POST", new RegExp(`^/admin/repairs/${ID}/status$`)],
  ["PATCH", new RegExp(`^/admin/repairs/${ID}$`)],
  ["POST", new RegExp(`^/admin/repairs/${ID}/parts$`)],
  ["PATCH", new RegExp(`^/admin/repairs/${ID}/parts/${ID}$`)],
  ["DELETE", new RegExp(`^/admin/repairs/${ID}/parts/${ID}$`)],
  ["PATCH", new RegExp(`^/admin/orders/${ID}/status$`)],
  ["POST", new RegExp(`^/admin/orders/${ID}/(collect|return|pickup|baridi-number|advance-received)$`)],
  ["POST", /^\/admin\/cash\/(open|close)$/],
];

export const actionOf = (method: string | undefined, url: string): boolean =>
  ACTIONS.some(([verb, route]) => verb === (method ?? "GET").toUpperCase() && route.test(url));

// Ce qui est créé hors ligne n'a pas encore d'identifiant sur le serveur : on lui en donne un provisoire, négatif, tiré
// de l'identifiant de l'opération. Les gestes faits dessus partent après la création, avec le vrai numéro.
export const localId = (clientId: string): number => -(parseInt(clientId.replaceAll("-", "").slice(0, 12), 16) + 1);

export const targetsLocal = (url: string): boolean => /\/-\d+(\/|$)/.test(url);

export const retargetUrl = (url: string, from: number, to: number): string =>
  url
    .split("/")
    .map((part) => (part === String(from) ? String(to) : part))
    .join("/");

const REPAIR_STEPS: Record<string, string> = {
  received: "Reçu",
  quote: "Devis à valider",
  in_repair: "En réparation",
  ready: "Prêt",
  to_return: "À rendre sans réparation",
  returned: "Rendu",
};
const ORDER_STEPS: Record<string, string> = { confirmed: "confirmée", shipped: "expédiée", delivered: "livrée", cancelled: "annulée" };
const ORDER_ACTIONS: Record<string, string> = {
  collect: "Livraison encaissée",
  return: "Colis retourné",
  pickup: "Réservation récupérée",
  "baridi-number": "Numéros de paiement envoyés",
  "advance-received": "Avance reçue",
};

export function actionTitle(method: string, url: string, body: Record<string, unknown>): string {
  if (url === "/admin/cash/open") return "Ouverture de la caisse";
  if (url === "/admin/cash/close") return "Fermeture de la caisse";
  const [, , kind, , part] = url.split("/");
  const status = String(body.status ?? "");
  if (kind === "orders") return part === "status" ? `Commande : ${ORDER_STEPS[status] ?? status}` : (ORDER_ACTIONS[part] ?? "Commande");
  if (part === "status") return `Réparation : ${REPAIR_STEPS[status] ?? status}`;
  if (part === "parts") return method === "DELETE" ? "Réparation : pièce retirée" : "Réparation : pièce";
  return "Réparation : fiche modifiée";
}

// La règle du serveur (requireOpenCashDay), appliquée avant de garder un geste qui prend de l'argent. `cash` : la caisse
// gardée sur le téléphone, ouvertures en attente comprises ; `null` si on n'en sait rien, et le serveur tranchera.
type Drawer = { date: string; day: { closedAt: string | null } | null };

export function cashRefusal(url: string, body: Record<string, unknown>, due: number, cash: Drawer | null, today: string): string | null {
  const repairPaid = /^\/admin\/repairs\/.+\/status$/.test(url) && body.status === "returned" && due > 0;
  const pickup = /^\/admin\/orders\/.+\/pickup$/.test(url);
  if ((!repairPaid && !pickup) || !cash) return null;
  const open = cash.date === today && cash.day !== null && !cash.day.closedAt;
  return open ? null : "Ouvrez la journée de caisse d'abord";
}
