"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import type { AccessoryCatalog } from "@/types/api";
import AccessoryBrowser from "./AccessoryBrowser";

function Reader({ catalog }: { catalog: AccessoryCatalog }) {
  return <AccessoryBrowser catalog={catalog} search={useSearchParams()} />;
}

// La page des accessoires, filtrée selon l'adresse. Le HTML préparé d'avance (05/12) montre tous les accessoires : le
// navigateur applique ensuite les filtres de l'adresse.
export default function AccessoryFromAddress({ catalog }: { catalog: AccessoryCatalog }) {
  return (
    <Suspense fallback={<AccessoryBrowser catalog={catalog} search={new URLSearchParams()} />}>
      <Reader catalog={catalog} />
    </Suspense>
  );
}
