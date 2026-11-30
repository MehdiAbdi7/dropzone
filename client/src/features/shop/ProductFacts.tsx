import Link from "next/link";
import type { ProductDetail } from "@/types/api";
import SpecList from "./SpecList";
import { modelSpecs } from "./specRows";

// La description, les modèles compatibles et les caractéristiques d'un produit : à chaque
// étape du parcours (décision de Mehdi du 05/11).
// `descriptionMobileOnly` (26/11) : sur ordinateur, la visionneuse de couleurs montre déjà la description
// dans son conteneur (colonne de droite) ; ici elle ne reste que sur téléphone, où la visionneuse n'a pas la place.
export default function ProductFacts({
  product,
  withDescription = true,
  descriptionMobileOnly = false,
  withFixedOptions = true,
  withSpecs = true,
  specsDesktopOnly = false,
}: {
  product: ProductDetail;
  withDescription?: boolean;
  descriptionMobileOnly?: boolean;
  // Les options sans choix du neuf (RAM unique, SIM unique…) rejoignent les caractéristiques (29/11). Pas sur la page des
  // occasions : leurs options sont celles de chaque exemplaire, pas du modèle.
  withFixedOptions?: boolean;
  // Faux quand rien ne doit montrer le tableau (voir specsDesktopOnly pour la carte d'appareil).
  withSpecs?: boolean;
  // Quand la carte d'un appareil est ouverte (29/11) : sur téléphone, elle contient déjà les caractéristiques du modèle (le
  // tableau d'ici est caché) ; sur ordinateur, sa colonne est trop étroite, donc ce tableau pleine largeur, sur deux colonnes,
  // les montre dessous et la carte ne garde que les lignes de l'appareil.
  specsDesktopOnly?: boolean;
}) {
  const specs = withSpecs ? modelSpecs(product, withFixedOptions) : [];
  return (
    <div className="space-y-5">
      {withDescription ? (
        <p className={`max-w-prose text-ink-muted${descriptionMobileOnly ? " md:hidden" : ""}`}>{product.description}</p>
      ) : null}

      {product.compatibleModels.length > 0 ? (
        <p className="text-sm">
          <span className="font-semibold">Compatible avec : </span>
          {product.compatibleModels.map((model, index) => (
            <span key={model.slug}>
              {index > 0 ? ", " : ""}
              <Link href={`/produits?model=${model.slug}`} className="text-blue-ink underline">
                {model.name}
              </Link>
            </span>
          ))}
        </p>
      ) : null}

      {specs.length > 0 ? (
        <section aria-labelledby="specs" className={`space-y-3${specsDesktopOnly ? " max-lg:hidden" : ""}`}>
          <h2 id="specs" className="text-xl">
            Caractéristiques
          </h2>
          <div className="card px-4">
            <SpecList rows={specs} wide />
          </div>
        </section>
      ) : null}
    </div>
  );
}
