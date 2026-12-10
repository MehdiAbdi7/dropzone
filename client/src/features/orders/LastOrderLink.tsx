"use client";

import Link from "next/link";
import { PackageIcon } from "@/components/ui/icons";
import { useLastOrder } from "./lastOrder";

// L'icône « ma dernière commande » de la barre du haut : absente tant que rien n'a été commandé depuis ce navigateur.
export default function LastOrderLink() {
  const last = useLastOrder();
  if (!last) return null;
  const label = `Suivre ma dernière commande (${last.reference})`;
  return (
    <Link href={`/suivi?numero=${last.reference}`} className="icon-btn relative text-blue-ink" aria-label={label} title={label}>
      <PackageIcon />
      <span aria-hidden="true" className="absolute right-1.5 top-1.5 size-2 rounded-full bg-red" />
    </Link>
  );
}
