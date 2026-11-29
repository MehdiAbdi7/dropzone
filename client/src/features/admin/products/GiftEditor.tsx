"use client";

import { useState } from "react";
import { formatPrice } from "@/lib/format";
import type { GiftOption } from "@/features/admin/api/productsApi";
import GiftPicker from "./GiftPicker";
import type { VariantDraft } from "./productDraft";

// Les articles offerts : pris dans les accessoires du catalogue (GET /admin/gift-options), par la fenêtre de choix (GiftPicker,
// 29/11) qui les trie comme la Boutique.
export default function GiftEditor({
  variant,
  giftOptions,
  onChange,
}: {
  variant: VariantDraft;
  giftOptions: GiftOption[];
  onChange: (gifts: VariantDraft["gifts"]) => void;
}) {
  const [picking, setPicking] = useState(false);
  const labelOf = (id: number) => giftOptions.find((option) => option.id === id);

  return (
    <div className="space-y-3">
      {variant.gifts.length === 0 ? <p className="text-sm text-ink-muted">Aucun article offert.</p> : null}
      <ul className="space-y-2">
        {variant.gifts.map((gift) => {
          const option = labelOf(gift.giftVariantId);
          return (
            <li key={gift.giftVariantId} className="flex flex-wrap items-center gap-3 text-sm">
              <span className="flex-1">
                {option ? `${option.label}, ${formatPrice(option.price)} (stock ${option.stock})` : `Article n° ${gift.giftVariantId}`}
              </span>
              <label className="flex items-center gap-2">
                Quantité
                <input
                  className="input min-h-9 w-16 py-1"
                  inputMode="numeric"
                  value={gift.quantity}
                  onChange={(event) =>
                    onChange(
                      variant.gifts.map((g) =>
                        g.giftVariantId === gift.giftVariantId
                          ? { ...g, quantity: Math.max(1, Math.min(5, Number(event.target.value) || 1)) }
                          : g,
                      ),
                    )
                  }
                />
              </label>
              <button
                type="button"
                className="text-red underline"
                onClick={() => onChange(variant.gifts.filter((g) => g.giftVariantId !== gift.giftVariantId))}
              >
                Retirer
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" className="btn btn-secondary btn-small" onClick={() => setPicking(true)}>
        Choisir un accessoire à offrir…
      </button>
      <GiftPicker
        open={picking}
        options={giftOptions}
        offeredIds={variant.gifts.map((gift) => gift.giftVariantId)}
        onOffer={(id) => onChange([...variant.gifts, { giftVariantId: id, quantity: 1 }])}
        onClose={() => setPicking(false)}
      />
    </div>
  );
}
