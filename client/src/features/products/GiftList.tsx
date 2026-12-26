import { formatOptions, formatPrice } from "@/lib/format";
import type { Gift } from "@/types/api";

// Les articles offerts avec un appareil, neuf scellé ou affaire : « Offert », avec le
// prix normal barré pour montrer la valeur du cadeau. Un cadeau épuisé est annoncé, pas caché.
export default function GiftList({ gifts }: { gifts: Gift[] }) {
  if (gifts.length === 0) {
    return null;
  }
  return (
    // Sur ordinateur, tout à la suite : la fiche tient dans l'écran, une ligne par cadeau la faisait défiler.
    <div className="gift-strip rounded-lg border border-red/40 bg-red-soft p-3 lg:flex lg:flex-wrap lg:items-baseline lg:gap-x-4 lg:py-1.5">
      <p className="text-sm font-bold text-red">Offert avec cet appareil</p>
      <ul className="mt-2 space-y-1 text-sm lg:mt-0 lg:flex lg:flex-wrap lg:gap-x-4 lg:space-y-0">
        {gifts.map((gift) => (
          <li key={gift.reference} className="flex flex-wrap items-baseline justify-between gap-x-3 lg:gap-x-1.5">
            <span className={gift.available ? "" : "text-ink-muted line-through"}>
              {gift.quantity > 1 ? `${gift.quantity} × ` : ""}
              {gift.name}
              {Object.keys(gift.options).length > 0 ? ` (${formatOptions(gift.options)})` : ""}
            </span>
            {gift.available ? (
              <span>
                <s className="text-ink-muted">{formatPrice(gift.price * gift.quantity)}</s>{" "}
                <strong className="text-red">Offert</strong>
              </span>
            ) : (
              <span className="text-ink-muted">Épuisé</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
