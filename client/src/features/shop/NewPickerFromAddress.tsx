"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, type ComponentProps } from "react";
import type { Variant } from "@/types/api";
import NewPicker from "./NewPicker";
import { pickerSearch } from "./pickerAddress";

type Props = Omit<ComponentProps<typeof NewPicker>, "requested">;

// L'adresse suit l'affichage, sans empiler d'historique.
function writeAddress(variant: Variant) {
  const url = new URL(window.location.href);
  url.search = pickerSearch(url.search.slice(1), variant);
  window.history.replaceState(null, "", url);
}

function Reader(props: Props) {
  const search = useSearchParams();
  // `?variante=` l'emporte sur les choix d'une affiche : c'est le dernier article que le client a regardé.
  const reference = search.get("variante") ?? undefined;
  return <NewPicker {...props} requested={reference ? undefined : Object.fromEntries(search)} initialReference={reference} onCurrent={writeAddress} />;
}

// Le choix d'un accessoire, avec les options demandées par l'adresse (« ?Puissance=45%20W », la colonne d'une affiche).
// Lues dans le navigateur (05/12) : la page est préparée d'avance.
export default function NewPickerFromAddress(props: Props) {
  return (
    <Suspense fallback={<NewPicker {...props} />}>
      <Reader {...props} />
    </Suspense>
  );
}
