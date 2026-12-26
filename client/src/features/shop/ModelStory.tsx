import type { ProductDetail } from "@/types/api";
import { highlights, presentation } from "./description";
import FactSheet from "./FactSheet";
import type { JourneyCondition } from "./journey";
import { modelSpecs } from "./specRows";

// Sous la fiche d'un appareil : sa présentation en grand, puis ses points forts, comme dans la fiche (24/12, « le texte est mal fait » : la
// description était un pavé qui recopiait la fiche technique).
export default function ModelStory({ product, condition }: { product: ProductDetail; condition: JourneyCondition }) {
  const points = highlights(modelSpecs(product, condition === "new"));
  return (
    <section aria-labelledby="model-story" className="model-story card neon-deco space-y-4 p-4 lg:p-6">
      {/* Trois niveaux bien distincts (26/12, « le titre et le texte se ressemblent ») : « En bref » en petit bleu, le nom en grand,
          la présentation en gris plus fin. */}
      <div>
        <h2 id="model-story">
          <span className="model-story-kicker">En bref</span>
          {product.name}
        </h2>
        <p className="model-story-text">{presentation(product.description)}</p>
      </div>
      {points.length > 0 ? <FactSheet groups={[{ title: "", rows: points }]} /> : null}
    </section>
  );
}
