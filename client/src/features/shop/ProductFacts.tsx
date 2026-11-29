import Link from "next/link";
import { SPEC_ORDER } from "@/config/catalog";
import { orderedEntries } from "@/lib/format";
import { fixedOptions } from "./stock";
import type { ProductDetail } from "@/types/api";

// La description, les modèles compatibles et les caractéristiques d'un produit : à chaque
// étape du parcours (décision de Mehdi du 05/11).
// `descriptionMobileOnly` (26/11) : sur ordinateur, la visionneuse de couleurs montre déjà la description
// dans son conteneur (colonne de droite) ; ici elle ne reste que sur téléphone, où la visionneuse n'a pas la place.
export default function ProductFacts({
  product,
  withDescription = true,
  descriptionMobileOnly = false,
  withFixedOptions = true,
}: {
  product: ProductDetail;
  withDescription?: boolean;
  descriptionMobileOnly?: boolean;
  // Les options sans choix du neuf (RAM unique, SIM unique…) rejoignent les caractéristiques (29/11). Pas sur la page des
  // occasions : leurs options sont celles de chaque exemplaire, pas du modèle.
  withFixedOptions?: boolean;
}) {
  const merged = { ...(withFixedOptions ? fixedOptions(product.variants) : {}), ...product.specs };
  const specs = orderedEntries(merged, SPEC_ORDER);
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
        <section aria-labelledby="specs" className="space-y-3">
          <h2 id="specs" className="text-xl">
            Caractéristiques
          </h2>
          <dl className="card divide-y divide-line">
            {specs.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 px-4 py-3 text-sm">
                <dt className="text-ink-muted">{label}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
    </div>
  );
}
