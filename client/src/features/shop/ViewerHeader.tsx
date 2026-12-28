import BrandLogo from "@/components/ui/BrandLogo";
import DealBand from "@/components/ui/DealBand";
import { brandLook, withoutBrand } from "@/config/brandLogos";
import { CONDITION_LABELS } from "@/config/catalog";
import type { Variant } from "@/types/api";

// L'en-tête des visionneuses (couleurs, variantes) : le même que celui de l'affiche de la série et du choix Neuf ou
// Occasion (18/12, demande de Mehdi : « le titre et un conteneur toujours les mêmes »). Le vrai logo de la marque
// devant le nom du modèle, comme dans le grand bloc de la Boutique (26/12, demande de Mehdi ; il n'y en avait pas depuis le 18/12), puis l'état choisi en capitales, toujours visible, en pastille à la couleur de son identité (bleu le neuf, rouge l'occasion, comme sur les cartes).
// Pas de pastilles d'usage ni de gamme au-dessus de la photo (28/12, demande de Mehdi) : la section Performances les dit.
export default function ViewerHeader({ title, brand, condition, deal = false }: { title: string; brand: string | undefined; condition: Variant["condition"]; deal?: boolean }) {
  // SAMSUNG est déjà écrit par le logo : « Galaxy S25 » derrière lui.
  const name = brand && brandLook(brand)?.named ? withoutBrand(title, brand) : title;
  return (
    <header className="poster-header viewer-head relative px-4 text-center">
      <h1 className="poster-title poster-headline">
        {brand ? <BrandLogo name={brand} /> : null}
        <span>
          {name === title ? null : <span className="sr-only">{brand} </span>}
          {name}
        </span>
      </h1>
      <p className="viewer-kicker flex-wrap items-center justify-center gap-2">
        <span className={`badge ${condition === "new" ? "badge-new" : "badge-refurb"}`}>{CONDITION_LABELS[condition]}</span>
        {/* « Bonne affaire », en haut à côté de l'état (28/12, captures de Mehdi) : seul sur la fiche, à la même place partout. */}
        {deal ? <DealBand /> : null}
      </p>
    </header>
  );
}
