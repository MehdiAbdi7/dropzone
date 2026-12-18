import { CONDITION_LABELS } from "@/config/catalog";
import type { Variant } from "@/types/api";

// L'en-tête des visionneuses (couleurs, variantes) : le même que celui de l'affiche de la série et du choix Neuf ou
// Occasion (18/12, demande de Mehdi : « le titre et un conteneur toujours les mêmes »). Pas de logo (18/12, demande de Mehdi) : le nom du
// modèle en grand, puis l'état choisi en capitales, toujours visible et à la couleur de son identité (bleu le neuf, rouge l'occasion).
export default function ViewerHeader({ title, condition }: { title: string; condition: Variant["condition"] }) {
  return (
    <header className="poster-header viewer-head relative px-4 text-center">
      <h1 className="poster-title poster-headline">{title}</h1>
      <p className="viewer-kicker text-xs font-bold tracking-[0.28em] uppercase" data-condition={condition}>
        {CONDITION_LABELS[condition]}
      </p>
    </header>
  );
}
