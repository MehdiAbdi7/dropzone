"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import ConfirmationView from "./ConfirmationView";

function Reader() {
  const number = useSearchParams().get("numero");
  return <ConfirmationView number={number && /^\d+$/.test(number) ? number : undefined} />;
}

// Le numéro de la commande est lu dans le navigateur (05/12) : la page est préparée d'avance.
export default function ConfirmationFromAddress() {
  return (
    <Suspense>
      <Reader />
    </Suspense>
  );
}
