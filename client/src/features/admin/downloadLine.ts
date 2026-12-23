import type { WarmState } from "@/lib/offline/catalog";
import type { DownloadState } from "@/lib/offline/downloadAll";

// Ce que dit la ligne sous « Télécharger le back-office ».
const STEPS = { catalogue: "Catalogue et photos", données: "Données", écrans: "Écrans" };

const two = { day: "2-digit", month: "2-digit" } as const;
const hour = { hour: "2-digit", minute: "2-digit" } as const;

export function downloadLine({ state, warm, at, bytes, online }: { state: DownloadState; warm: WarmState; at: number; bytes: number; online: boolean }): string {
  if (state.status === "running") {
    // Pendant la tournée du catalogue, l'avancement est celui de la tournée.
    const { done, total } = state.step === "catalogue" ? warm : state;
    return total > 0 ? `${STEPS[state.step]}… ${done} sur ${total}` : `${STEPS[state.step]}…`;
  }
  if (state.status === "unavailable") return "Disponible seulement sur la version en ligne du site.";
  if (state.status === "partial") return `Incomplet : ${state.failed} ${state.failed > 1 ? "éléments manqués" : "élément manqué"}. Réessayez avec du réseau.`;
  const date = new Date(at);
  const size = (bytes / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  const last =
    at > 0
      ? `Téléchargé le ${date.toLocaleDateString("fr-FR", two)} à ${date.toLocaleTimeString("fr-FR", hour)}, ${size} Mo.`
      : "Pas encore téléchargé sur cet appareil.";
  // Juste après un téléchargement : on dit s'il y avait quelque chose de nouveau.
  if (state.status === "done") return `${state.changes === 0 ? "Déjà à jour, rien de nouveau." : "Nouveautés téléchargées."} ${last}`;
  return online ? last : `Hors ligne. ${last}`;
}
