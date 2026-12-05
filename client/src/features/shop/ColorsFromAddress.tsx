"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, type ComponentProps } from "react";
import ColorsExplorer from "./ColorsExplorer";
import VariantExplorer from "./VariantExplorer";
import { usesVariantViewer } from "./variantViewerRules";

type Props = Omit<ComponentProps<typeof ColorsExplorer>, "params">;

// Un PC ou une tablette se parcourt par variantes (05/12), les autres appareils par couleurs.
function Explorer(props: ComponentProps<typeof ColorsExplorer>) {
  return usesVariantViewer(props.product.category.kind) ? <VariantExplorer {...props} /> : <ColorsExplorer {...props} />;
}

function Reader(props: Props) {
  const search = useSearchParams();
  const read = (key: string) => search.get(key) ?? undefined;
  return <Explorer {...props} params={{ preview: read("apercu"), couleur: read("couleur"), etat: read("etat"), variante: read("variante") }} />;
}

// La visionneuse, ouverte sur ce que demande l'adresse. L'adresse est lue dans le navigateur (05/12) : lue par la page,
// elle empêchait de la préparer d'avance. Le HTML préparé montre la visionneuse à son état de départ.
export default function ColorsFromAddress(props: Props) {
  return (
    <Suspense fallback={<Explorer {...props} params={{}} />}>
      <Reader {...props} />
    </Suspense>
  );
}
