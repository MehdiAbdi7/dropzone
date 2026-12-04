"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, type ComponentProps } from "react";
import NewPicker from "./NewPicker";

type Props = Omit<ComponentProps<typeof NewPicker>, "requested">;

function Reader(props: Props) {
  const search = useSearchParams();
  return <NewPicker {...props} requested={Object.fromEntries(search)} />;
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
