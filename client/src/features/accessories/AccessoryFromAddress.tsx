"use client";

import { useSearchParams } from "next/navigation";
import { type ComponentProps, Suspense } from "react";
import AccessoryBrowser from "./AccessoryBrowser";

type Props = Omit<ComponentProps<typeof AccessoryBrowser>, "address">;

function Reader(props: Props) {
  return <AccessoryBrowser {...props} address={useSearchParams()} />;
}

// La page des accessoires, filtrée selon l'adresse. Le HTML préparé d'avance (05/12) montre la vitrine des types : le
// navigateur applique ensuite les filtres de l'adresse.
export default function AccessoryFromAddress(props: Props) {
  return (
    <Suspense fallback={<AccessoryBrowser {...props} address={new URLSearchParams()} />}>
      <Reader {...props} />
    </Suspense>
  );
}
