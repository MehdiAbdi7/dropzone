import type { PartState } from "@/lib/offline/downloadAll";
import type { Part } from "@/lib/offline/versions";
import type { Role } from "@/types/api";

// Ce que dit chaque ligne de la fenêtre « Télécharger le back-office ».

export function partLabel(part: Part, role: Role): string {
  if (part === "pages") return "Pages";
  if (part === "catalog") return "Catalogue";
  if (part === "photos") return "Photos";
  if (part === "repairs") return "Réparations et pièces";
  if (part === "orders") return role === "store_manager" ? "Caisse et ventes du jour" : "Commandes et caisse";
  if (role === "technician") return "Reprises";
  return role === "admin" ? "Clients, statistiques et réglages" : "Clients et reprises";
}

export function megabytes(bytes: number): string {
  // Une petite partie n'est pas vide : « 0,1 Mo » au moins.
  return `${Math.max(bytes / 1_000_000, bytes > 0 ? 0.1 : 0).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;
}

// Une mise à jour des pages : combien de pages sont refaites. Tout le reste : les Mo reçus sur le total annoncé, comme le
// texte. Jamais 100 % avant la fin, le total annoncé n'étant pas au Ko près.
export function percentOf(part: Part, { at, done, total, bytes, expected }: PartState): number {
  const share = part === "pages" && at > 0 ? done / (total || 1) : bytes / (expected || 1);
  return Math.min(99, Math.floor(share * 100));
}

const plural = (count: number, one: string, many: string) => `${count.toLocaleString("fr-FR")} ${count > 1 ? many : one}`;
const day = { day: "2-digit", month: "2-digit" } as const;
const hour = { hour: "2-digit", minute: "2-digit" } as const;

export function partLine(part: Part, state: PartState): string {
  const { status, at, size, news, count, expected, reason, done, total, bytes, fresh, failed } = state;
  // Sans réponse du serveur, aucun poids n'est annoncé.
  const about = expected > 0 ? `, environ ${megabytes(expected)}` : "";
  if (status === "waiting") return at > 0 && part !== "photos" ? "En attente" : `En attente${about}`;
  if (status === "running") {
    const received = expected > 0 ? `${megabytes(Math.min(bytes, expected))} sur ${megabytes(expected)}` : megabytes(bytes);
    // Déjà téléchargé une fois : on relit, et seul le nouveau pèse.
    if (at > 0 && part === "pages") return `${megabytes(fresh)} de nouveau, ${done} pages sur ${total}`;
    return at > 0 && part !== "photos" ? `${megabytes(fresh)} de nouveau, ${received} vérifiés` : received;
  }
  if (status === "unavailable") return "Disponible seulement sur la version en ligne du site.";
  if (status === "partial" && part === "photos" && reason) return `Il manque ${plural(failed, "photo", "photos")} (${reason}). Réessayez dans un moment.`;
  if (status === "partial") return `Incomplet : ${plural(failed, "élément manqué", "éléments manqués")}. Réessayez avec du réseau.`;
  if (part === "photos" && count > 0) {
    return `${plural(count, at > 0 ? "nouvelle photo" : "photo", at > 0 ? "nouvelles photos" : "photos")}${about}`;
  }
  if (at === 0) return `Pas encore téléchargé${about}`;
  if (news) {
    if (part === "pages") return "Le site a été mis à jour";
    return part === "catalog" && count > 0 ? plural(count, "produit a changé", "produits ont changé") : "Du nouveau à télécharger";
  }
  const date = new Date(at);
  return `À jour, ${megabytes(size)}, le ${date.toLocaleDateString("fr-FR", day)} à ${date.toLocaleTimeString("fr-FR", hour)}`;
}
