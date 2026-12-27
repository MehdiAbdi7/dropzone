"use client";

import { useState } from "react";
import type { VariantDraft } from "./productDraft";

const digits = (value: string) => value.replace(/\D/g, "").slice(0, 3);

// La santé de la batterie : un chiffre exact, ou pour un lot « entre 86 et 94 % ».
// `bare` : la ligne qui le contient dit déjà « Batterie ».
export default function BatteryField({ variant, idOf, set, bare = false }: { variant: VariantDraft; idOf: (name: string) => string; set: (patch: Partial<VariantDraft>) => void; bare?: boolean }) {
  const [range, setRange] = useState(variant.batteryHealthMax !== "");
  const input = (name: "batteryHealth" | "batteryHealthMax", id: string, label: string) => (
    <input id={id} aria-label={label} className="input w-20 text-center" inputMode="numeric" value={variant[name]} onChange={(event) => set({ [name]: digits(event.target.value) })} />
  );
  return (
    <div className="min-w-0">
      <label className={bare ? "sr-only" : "label"} htmlFor={idOf("battery")}>
        Santé de la batterie (%, facultatif)
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Forme de la batterie" className="segmented">
          {([false, true] as const).map((value) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={range === value}
              onClick={() => {
                setRange(value);
                if (!value) set({ batteryHealthMax: "" });
              }}
            >
              {value ? "Entre deux" : "Exacte"}
            </button>
          ))}
        </div>
        {input("batteryHealth", idOf("battery"), range ? "Batterie la plus basse" : "Santé de la batterie")}
        {range ? (
          <>
            <span className="text-sm text-ink-muted">et</span>
            {input("batteryHealthMax", idOf("battery-max"), "Batterie la plus haute")}
          </>
        ) : null}
      </div>
    </div>
  );
}
