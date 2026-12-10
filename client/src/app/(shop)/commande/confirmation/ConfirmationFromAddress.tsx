"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { orderNumberFrom } from "@/features/orders/orderNumber";
import ConfirmationView from "./ConfirmationView";

function Reader() {
  return <ConfirmationView number={orderNumberFrom(useSearchParams().get("numero"))} />;
}

// Le numéro de la commande est lu dans le navigateur (05/12) : la page est préparée d'avance.
export default function ConfirmationFromAddress() {
  return (
    <Suspense>
      <Reader />
    </Suspense>
  );
}
