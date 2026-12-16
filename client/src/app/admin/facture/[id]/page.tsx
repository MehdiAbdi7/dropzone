"use client";

import Link from "next/link";
import { use, useState } from "react";
import { canAccess, homeFor } from "@/features/admin/access";
import { useInvoiceQuery } from "@/features/admin/api/invoiceApi";
import { useAdminRole } from "@/features/admin/AdminRoleContext";
import { downloadInvoice } from "@/features/admin/invoice/downloadInvoice";
import InvoiceSheet from "@/features/admin/invoice/InvoiceSheet";
import { applyVat } from "@/features/admin/invoice/invoiceView";
import { errorMessage } from "@/lib/errors";

// La facture d'une commande (lot 6, 15/11) : préremplie avec toutes les infos de la commande et son type.
// « Imprimer » ouvre la fenêtre d'impression du navigateur, où « Enregistrer en PDF » la télécharge : pas de
// bibliothèque PDF. La première ouverture attribue le numéro (F-2026-0001…), il ne change plus ensuite.
// Quand la facture n'est pas encore possible (livraison pas confirmée, retrait pas récupéré…), l'API le dit.
export default function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const role = useAdminRole();
  const orderId = Number(id);
  const { data, error, isLoading } = useInvoiceQuery(orderId, { skip: !Number.isInteger(orderId) || orderId < 1 });
  // La TVA se décide devant la facture (10/12, demande de Mehdi) : cochée, elle s'ajoute au prix. Éteinte à chaque
  // ouverture.
  const [withVat, setWithVat] = useState(false);
  const invoice = data ? applyVat(data, withVat) : undefined;

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center gap-3">
        {/* L'Historique est à l'admin : les autres rôles reviennent sur leur première page. */}
        <Link href={canAccess(role, "/admin/statistiques") ? "/admin/statistiques?voir=ventes" : homeFor(role)} className="btn btn-secondary">
          ← Retour
        </Link>
        {/* Sur ordinateur, la feuille A4 telle qu'à l'écran ; le téléchargement marche partout. */}
        <button type="button" className="btn btn-primary pointer-coarse:hidden" disabled={!data} onClick={() => window.print()}>
          Imprimer
        </button>
        {invoice ? (
          <button type="button" className="btn btn-secondary" onClick={() => downloadInvoice(invoice)}>
            Télécharger
          </button>
        ) : null}
        {data?.vat ? (
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
            <input type="checkbox" className="size-5 accent-[var(--blue)]" checked={withVat} onChange={(event) => setWithVat(event.target.checked)} />
            Avec la TVA ({data.vat.rate} %)
          </label>
        ) : null}
      </div>
      {isLoading ? <p className="text-ink-muted">Préparation de la facture…</p> : null}
      {error ? (
        <p role="alert" className="field-error">
          {errorMessage(error)}
        </p>
      ) : null}
      {invoice ? <InvoiceSheet invoice={invoice} /> : null}
    </div>
  );
}
