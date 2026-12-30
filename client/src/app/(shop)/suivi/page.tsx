import type { Metadata } from "next";
import { Suspense } from "react";
import TrackChoice from "@/features/orders/TrackChoice";
import TrackFromAddress from "@/features/orders/TrackFromAddress";

export const metadata: Metadata = { title: "Suivre une commande ou une réparation" };

// Arrivé par un lien qui porte déjà le numéro (email, page rechargée) : le formulaire préparé d'avance reste caché, sinon il
// apparaîtrait un instant avant la commande (30/12). Le logo de chargement le remplace (`data-logo-wait`, utilities.css).
const hideForm = `if(/[?&]numero=/.test(location.search)){var f=document.currentScript.previousElementSibling.querySelector(".container-page");f.style.visibility="hidden";f.dataset.logoWait=""}`;

export default function TrackPage() {
  // Le HTML préparé d'avance montre le formulaire vide ; le navigateur le remplit ensuite d'après l'adresse.
  return (
    <Suspense
      fallback={
        <>
          <TrackChoice initialKind="order" />
          <script dangerouslySetInnerHTML={{ __html: hideForm }} />
        </>
      }
    >
      <TrackFromAddress />
    </Suspense>
  );
}
