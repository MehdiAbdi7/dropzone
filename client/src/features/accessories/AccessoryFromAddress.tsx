"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import type { ShelfArt } from "@/features/shop/ChoiceHelp";
import type { AccessoryCatalog } from "@/types/api";
import AccessoryBrowser from "./AccessoryBrowser";

function Reader({ catalog, shelf }: { catalog: AccessoryCatalog; shelf: ShelfArt }) {
  return <AccessoryBrowser catalog={catalog} shelf={shelf} search={useSearchParams()} />;
}

// La page des accessoires, filtrée selon l'adresse. Le HTML préparé d'avance (05/12) montre tous les accessoires : le
// navigateur applique ensuite les filtres de l'adresse.
export default function AccessoryFromAddress({ catalog, shelf }: { catalog: AccessoryCatalog; shelf: ShelfArt }) {
  return (
    <Suspense fallback={<AccessoryBrowser catalog={catalog} shelf={shelf} search={new URLSearchParams()} />}>
      <Reader catalog={catalog} shelf={shelf} />
    </Suspense>
  );
}
