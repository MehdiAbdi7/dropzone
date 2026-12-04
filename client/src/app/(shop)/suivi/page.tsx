import type { Metadata } from "next";
import { Suspense } from "react";
import TrackChoice from "@/features/orders/TrackChoice";
import TrackFromAddress from "@/features/orders/TrackFromAddress";

export const metadata: Metadata = { title: "Suivre une commande ou une réparation" };

export default function TrackPage() {
  // Le HTML préparé d'avance montre le formulaire vide ; le navigateur le remplit ensuite d'après l'adresse.
  return (
    <Suspense fallback={<TrackChoice initialKind="order" />}>
      <TrackFromAddress />
    </Suspense>
  );
}
