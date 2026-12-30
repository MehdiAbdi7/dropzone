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

// Le poids d'une photo réduite, tant qu'aucune n'est gardée pour le mesurer.
const PHOTO_BYTES = 25_000;

export const percentOf = ({ done, total }: PartState) => (total > 0 ? Math.floor((done / total) * 100) : 0);

const plural = (count: number, one: string, many: string) => `${count.toLocaleString("fr-FR")} ${count > 1 ? many : one}`;
const day = { day: "2-digit", month: "2-digit" } as const;
const hour = { hour: "2-digit", minute: "2-digit" } as const;

export function partLine(part: Part, state: PartState): string {
  const { status, at, size, news, count, reason, done, total, bytes, fresh, failed } = state;
  if (status === "waiting") return "En attente";
  if (status === "running") {
    if (done === 0) return "Préparation…";
    // Déjà téléchargé une fois : on relit, et seul le nouveau pèse.
    if (at > 0 && part !== "photos") return `${megabytes(fresh)} de nouveau, ${done} sur ${total} vérifiés`;
    // Le total n'est connu qu'à la fin : on l'estime d'après ce qui est déjà arrivé.
    return `${megabytes(bytes)} sur environ ${megabytes((bytes / done) * total)}`;
  }
  if (status === "unavailable") return "Disponible seulement sur la version en ligne du site.";
  if (status === "partial" && part === "photos" && reason) return `Il manque ${plural(failed, "photo", "photos")} (${reason}). Réessayez dans un moment.`;
  if (status === "partial") return `Incomplet : ${plural(failed, "élément manqué", "éléments manqués")}. Réessayez avec du réseau.`;
  if (part === "photos" && count > 0) {
    return `${plural(count, at > 0 ? "nouvelle photo" : "photo", at > 0 ? "nouvelles photos" : "photos")}, environ ${megabytes(count * PHOTO_BYTES)}`;
  }
  if (at === 0) return "Pas encore téléchargé";
  if (news) {
    if (part === "pages") return "Le site a été mis à jour";
    return part === "catalog" && count > 0 ? plural(count, "produit a changé", "produits ont changé") : "Du nouveau à télécharger";
  }
  const date = new Date(at);
  return `À jour, ${megabytes(size)}, le ${date.toLocaleDateString("fr-FR", day)} à ${date.toLocaleTimeString("fr-FR", hour)}`;
}
