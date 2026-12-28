"use client";

import Link from "next/link";
import { PackageIcon } from "@/components/ui/icons";
import ProductImage from "@/components/ui/ProductImage";
import { CONDITION_LABELS } from "@/config/catalog";
import { formatOptions, formatPrice } from "@/lib/format";
import QuantityStepper from "@/features/cart/QuantityStepper";
import { MAX_PER_LINE, setQuantity } from "@/features/cart/cartSlice";
import { useAppDispatch } from "@/lib/hooks";
import type { CartPreview } from "@/types/api";

// Les articles de la commande, toujours visibles (28/12, demande de Mehdi : sur téléphone ils étaient repliés) : sur
// téléphone en haut de page, sur ordinateur dans la colonne de droite. Chaque article a son bloc : photo, version, prix.
export default function CheckoutRecap({ preview }: { preview: CartPreview }) {
  const dispatch = useAppDispatch();
  const count = preview.lines.reduce((sum, line) => sum + line.quantity, 0);

  return (
    <section aria-label="Récapitulatif" className="card neon-deco order-1 space-y-3 p-4 lg:order-none lg:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg lg:text-xl">{count > 1 ? `Vos ${count} articles` : "Votre article"}</h2>
        <Link href="/panier" className="text-sm text-blue-ink underline">
          Modifier le panier
        </Link>
      </div>
      <ul className="space-y-3 lg:max-h-72 lg:overflow-y-auto">
        {preview.lines.map((line) => (
          <li key={line.reference} className="recap-item">
            <span className="checkout-thumb recap-item__photo">
              {line.image ? <ProductImage src={line.image} alt="" sizes="112px" /> : <PackageIcon size={28} />}
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-display text-base leading-snug font-bold">{line.isGift ? `${line.quantity} × ${line.name}` : line.name}</p>
              <p className="flex flex-wrap items-center gap-1.5 text-sm text-ink-muted">
                {line.isGift ? (
                  "Offert"
                ) : (
                  <>
                    <span className={`badge ${line.condition === "new" ? "badge-new" : "badge-refurb"}`}>{CONDITION_LABELS[line.condition]}</span>
                    {formatOptions(line.options)}
                  </>
                )}
              </p>
              {/* La quantité se change ici aussi (21/12) : pas besoin de repasser par le panier. Un cadeau suit son article. */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {line.isGift ? (
                  <span />
                ) : (
                  <QuantityStepper
                    value={line.quantity}
                    max={line.maxQuantity ?? MAX_PER_LINE}
                    label={`Quantité de ${line.name}`}
                    onChange={(next) => dispatch(setQuantity({ reference: line.reference, quantity: next, max: line.maxQuantity ?? MAX_PER_LINE }))}
                  />
                )}
                <span className="recap-item__price">{line.isGift ? "0 DA" : formatPrice(line.lineTotal)}</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
