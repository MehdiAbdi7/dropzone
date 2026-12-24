import PageTitle from "@/components/ui/PageTitle";
import RisingSubtitle from "@/features/home/RisingSubtitle";
import type { ProductKind } from "@/types/api";

// Assez court pour tenir sur une ligne de téléphone.
const TEXTS: Partial<Record<ProductKind, string>> = {
  laptop: "Filtrez par usage, budget ou marque.",
  accessory: "Filtrez par type, budget ou marque.",
};

// Au-dessus du grand bloc des résultats (24/12, demande de Mehdi) : le titre de la Boutique entre ses deux traits, et comment chercher.
export default function ResultsIntro({ kind }: { kind: ProductKind }) {
  return (
    <header className="results-intro space-y-1 text-center">
      <PageTitle title="Boutique" />
      <RisingSubtitle className="text-ink-muted" text={TEXTS[kind] ?? "Filtrez par état, budget ou marque."} />
    </header>
  );
}
