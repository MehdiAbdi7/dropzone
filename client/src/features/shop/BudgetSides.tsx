import { type CSSProperties, Fragment, type PointerEvent } from "react";
import { type Bounds, priceShape } from "./budget";

export const written = (value: number | null) => (value === null ? "" : new Intl.NumberFormat("fr-FR").format(value));
// Des chiffres seulement, rangés par milliers pendant la saisie.
export const typed = (text: string) => written(Number(text.replace(/\D/g, "")) || null);

const SIDES = [
  { side: "min", label: "Min", name: "Minimum (DA)" },
  { side: "max", label: "Max", name: "Maximum (DA)" },
] as const;

export type Amounts = { min: string; max: string };

// Les deux bouts du budget, partout pareils (27/12, demandes de Mehdi) : les montants s'écrivent, et une seule barre porte une
// rondelle pour chacun. Au-dessus, où sont les prix ; toucher la barre y amène la rondelle la plus proche. `onRelease` : une
// rondelle vient d'être lâchée.
export default function BudgetSides({ amounts, bounds, onChange, onRelease }: { amounts: Amounts; bounds: Bounds | null; onChange: (amounts: Amounts) => void; onRelease?: () => void }) {
  // Sans montant, la rondelle est au bout de la barre ; un montant écrit hors des prix s'y arrête aussi.
  const at = (side: keyof Amounts) => (bounds ? Math.min(bounds.max, Math.max(bounds.min, Number(amounts[side].replace(/\D/g, "")) || bounds[side])) : 0);
  const share = (amount: number) => (bounds ? ((amount - bounds.min) / (bounds.max - bounds.min)) * 100 : 0);
  const [from, to] = [share(at("min")), share(at("max"))];

  // Les rondelles ne se croisent pas. Au bout de la barre, il n'y a plus de limite de ce côté.
  function move(side: keyof Amounts, moved: number) {
    if (!bounds) return;
    const amount = side === "min" ? Math.min(moved, at("max") - bounds.step) : Math.max(moved, at("min") + bounds.step);
    onChange({ ...amounts, [side]: amount === bounds[side] ? "" : written(amount) });
  }

  // Un toucher sur la barre elle-même : les curseurs ne prennent que leurs rondelles, il arrive donc ici.
  function jump(event: PointerEvent<HTMLDivElement>) {
    if (!bounds || event.target !== event.currentTarget) return;
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    const price = bounds.min + Math.round((ratio * (bounds.max - bounds.min)) / bounds.step) * bounds.step;
    move(Math.abs(price - at("min")) <= Math.abs(price - at("max")) ? "min" : "max", price);
  }

  return (
    <>
      <div className="budget-fields">
        {SIDES.map(({ side, label, name }) => (
          <span key={side} className="budget-field">
            <input name={side} className="input" inputMode="numeric" autoComplete="off" aria-label={name} placeholder={label} value={amounts[side]} onChange={(event) => onChange({ ...amounts, [side]: typed(event.target.value) })} />
            {/* La monnaie, toujours écrite à côté du montant (le nom du champ la dit déjà aux lecteurs d'écran). */}
            <span aria-hidden="true">DA</span>
          </span>
        ))}
      </div>
      {bounds ? (
        <div className="budget-slider" style={{ "--from": from, "--to": to } as CSSProperties}>
          <div className="budget-chart" aria-hidden="true">
            {priceShape(bounds).map((height, index, all) => {
              const middle = ((index + 0.5) / all.length) * 100;
              return <span key={index} data-in={middle >= from && middle <= to ? "" : undefined} style={{ height: `${height ? 15 + height * 85 : 4}%` }} />;
            })}
          </div>
          {/* Les deux curseurs sont superposés ; quand ils sont tous les deux à droite, celui du minimum reste au-dessus. */}
          <div className="budget-bar" data-high={from > 50 ? "" : undefined} onPointerDown={jump} onPointerUp={(event) => event.target === event.currentTarget && onRelease?.()}>
            {SIDES.map(({ side, name }) => (
              <Fragment key={side}>
                <input type="range" data-side={side} aria-label={`${name}, au curseur`} aria-valuetext={`${written(at(side))} DA`} min={bounds.min} max={bounds.max} step={bounds.step} value={at(side)} onChange={(event) => move(side, Number(event.target.value))} onPointerUp={onRelease} onKeyUp={onRelease} />
                {/* Le prix au-dessus de la rondelle qu'on tient. */}
                <output className="budget-bubble" data-side={side} style={{ "--at": side === "min" ? from : to } as CSSProperties} aria-hidden="true">
                  {written(at(side))} DA
                </output>
              </Fragment>
            ))}
          </div>
        </div>
      ) : null}
    </>
  );
}
