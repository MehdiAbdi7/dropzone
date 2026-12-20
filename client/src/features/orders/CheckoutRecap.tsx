"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDownIcon, PackageIcon } from "@/components/ui/icons";
import ProductImage from "@/components/ui/ProductImage";
import { CONDITION_LABELS } from "@/config/catalog";
import { formatOptions, formatPrice } from "@/lib/format";
import QuantityStepper from "@/features/cart/QuantityStepper";
import { MAX_PER_LINE, setQuantity } from "@/features/cart/cartSlice";
import { useAppDispatch } from "@/lib/hooks";
import type { CartPreview } from "@/types/api";

// Les articles de la commande, avec leur photo. Sur téléphone, replié en haut de page (nombre d'articles et total) ;
// sur ordinateur, toujours ouvert dans la colonne de droite.
export default function CheckoutRecap({ preview }: { preview: CartPreview }) {
  const [open, setOpen] = useState(false);
  const dispatch = useAppDispatch();
  const count = preview.lines.reduce((sum, line) => sum + line.quantity, 0);
  const edit = (
    <Link href="/panier" className="text-sm text-blue-ink underline">
      Modifier le panier
    </Link>
  );

  return (
    <section aria-label="Récapitulatif" className="card neon-deco order-1 p-4 lg:order-none lg:p-5">
      <button
        type="button"
        className="flex min-h-11 w-full items-center gap-3 text-left lg:hidden"
        aria-expanded={open}
        aria-controls="recap-lines"
        onClick={() => setOpen(!open)}
      >
        <ChevronDownIcon size={20} className={`transition-transform ${open ? "rotate-180" : ""}`} />
        <span className="font-semibold">
          {count} article{count > 1 ? "s" : ""}
        </span>
        <span className="ml-auto font-display text-lg font-bold whitespace-nowrap">{formatPrice(preview.total)}</span>
      </button>
      <div className="hidden items-baseline justify-between gap-3 lg:flex">
        <h2 className="text-xl">Récapitulatif</h2>
        {edit}
      </div>
      <div id="recap-lines" className={`${open ? "block" : "hidden"} space-y-3 pt-3 lg:block`}>
        <ul className="space-y-3 lg:max-h-64 lg:overflow-y-auto">
          {preview.lines.map((line) => (
            <li key={line.reference} className="flex items-center gap-3 text-sm">
              <span className="checkout-thumb">
                {line.image ? <ProductImage src={line.image} alt="" sizes="64px" /> : <PackageIcon size={22} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{line.isGift ? `${line.quantity} × ${line.name}` : line.name}</span>
                <span className="block text-ink-muted">
                  {line.isGift
                    ? "Offert"
                    : `${CONDITION_LABELS[line.condition]}${Object.keys(line.options).length ? `, ${formatOptions(line.options)}` : ""}`}
                </span>
                {/* La quantité se change ici aussi (21/12) : pas besoin de repasser par le panier. Un cadeau suit son article. */}
                {line.isGift ? null : (
                  <span className="mt-1 block">
                    <QuantityStepper
                      value={line.quantity}
                      max={line.maxQuantity ?? MAX_PER_LINE}
                      label={`Quantité de ${line.name}`}
                      onChange={(next) => dispatch(setQuantity({ reference: line.reference, quantity: next, max: line.maxQuantity ?? MAX_PER_LINE }))}
                    />
                  </span>
                )}
              </span>
              <span className="font-semibold whitespace-nowrap">{line.isGift ? "0 DA" : formatPrice(line.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <p className="lg:hidden">{edit}</p>
      </div>
    </section>
  );
}
