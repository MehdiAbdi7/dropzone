import { splitTotal, withCountries, withCountryCount } from "./originSplit";
import ChoicePicker from "./ChoicePicker";
import type { VariantDraft } from "./productDraft";

// Le ou les pays d'origine d'un appareil (28/12, demande de Mehdi : six iPhone identiques venus de deux pays ne doivent pas
// faire deux variantes). À partir de deux pays, chacun a sa quantité ; chaque appareil aura sa référence et son pays.
// `max` : le nombre d'appareils mis sur la couleur. Les pays se partagent ce nombre, sans jamais le dépasser (28/12).
export default function OriginSplitEditor({ variant, max, onChange }: { variant: VariantDraft; max: number; onChange: (patch: Partial<VariantDraft>) => void }) {
  // Une variante à un seul pays n'a pas de répartition : son pays prend tout.
  const split = variant.origins.length > 0 ? variant.origins : variant.origin ? [{ origin: variant.origin, quantity: Math.max(max, 1) }] : [];
  const change = (origins: typeof split) => onChange({ origins, origin: origins.length === 1 ? origins[0].origin : "" });
  const total = splitTotal(split);
  const full = total >= max;

  return (
    <div className="min-h-[22rem] space-y-4">
      <ChoicePicker multiple dropdown inline group="origin" label="Pays d'origine" value={split.map((part) => part.origin)} onChange={(countries) => change(withCountries(split, countries, max))} />
      {max < 2 ? <p className="text-sm text-ink-muted">Pour plusieurs pays, mettez d&apos;abord le nombre d&apos;appareils sur la couleur.</p> : null}
      {split.length > 1 ? (
        <>
          <ul className="space-y-2">
            {split.map(({ origin, quantity }) => (
              <li key={origin} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface-2 py-1.5 pr-1.5 pl-3">
                <span className="min-w-0 flex-1 font-semibold break-words">{origin}</span>
                <span className="lot-stepper w-36! flex-none">
                  <button type="button" aria-label={`Un de moins : ${origin}`} disabled={quantity <= 1} onClick={() => change(withCountryCount(split, origin, quantity - 1))}>−</button>
                  <input aria-label={`Quantité : ${origin}`} inputMode="numeric" value={quantity} onChange={(event) => change(withCountryCount(split, origin, Math.min(max - total + quantity, Math.max(1, Number(event.target.value.replace(/\D/g, ""))))))} />
                  <button type="button" aria-label={`Un de plus : ${origin}`} disabled={full} onClick={() => change(withCountryCount(split, origin, quantity + 1))}>+</button>
                </span>
              </li>
            ))}
          </ul>
          <p className={`text-sm font-semibold ${total === max ? "" : "text-amber"}`} aria-live="polite">
            {total} sur {max} appareils{total < max ? `, il en reste ${max - total} à placer` : total > max ? ", c'est trop" : ". Chaque référence garde son pays."}
          </p>
        </>
      ) : null}
    </div>
  );
}
