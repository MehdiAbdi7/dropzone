import { PAYMENT_METHOD_LABELS } from "@/config/catalog";
import type { PaymentMethod } from "@/types/api";

const METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];

// Le moyen de paiement : les cinq sous les yeux, le choisi en bleu, partout où l'on encaisse ou rembourse.
export default function PaymentChoice({ label = "Moyen de paiement", value, onChange }: { label?: string; value: PaymentMethod | null; onChange: (method: PaymentMethod) => void }) {
  return (
    <div role="group" aria-label={label} className="segmented payment-choice">
      {METHODS.map((method) => (
        <button key={method} type="button" aria-pressed={value === method} onClick={() => onChange(method)}>
          {PAYMENT_METHOD_LABELS[method]}
        </button>
      ))}
    </div>
  );
}
