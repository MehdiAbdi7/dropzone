import type { ReactNode } from "react";
import { CheckIcon } from "@/components/ui/icons";

// Un choix en haut d'une fiche de la page du produit : un petit titre (« Stockage »), puis ses puces sur la même ligne.
// Le neuf (NewPicker) et, depuis le 24/12 (demande de Mehdi : « le même concept sur l'occasion »), les appareils d'occasion (UnitPicker).
export function ChoiceRow({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex w-full flex-wrap items-center gap-x-3 gap-y-2">
      <legend className="sr-only">{title}</legend>
      {/* Le même titre que dans la fiche dessous (card-tabs.css). Pas de cadre autour (26/12) : seules les puces se cliquent. */}
      <span aria-hidden className="text-sm font-semibold text-blue-ink max-sm:basis-full">
        {title}
      </span>
      <div className="flex flex-wrap gap-2 max-sm:w-full">{children}</div>
    </fieldset>
  );
}

// `stock` : ce qui reste, dans le coin ; 0 : épuisé, visible mais éteint. Sans lui : un appareil unique.
export function ChoiceChip({ label, chosen, stock, onPick }: { label: string; chosen: boolean; stock?: number; onPick: () => void }) {
  return (
    <button type="button" className="chip relative min-h-8 px-3 py-1 whitespace-nowrap" aria-pressed={chosen} disabled={stock === 0} onClick={onPick}>
      {chosen ? <CheckIcon className="size-4 shrink-0" /> : null}
      {label}
      {stock ? (
        <span
          aria-label={`${stock} en stock`}
          className="absolute -top-2 -right-2 flex size-5 items-center justify-center rounded-full bg-blue text-[0.6875rem] leading-none font-bold text-white shadow-sm ring-2 ring-surface"
        >
          {stock}
        </span>
      ) : null}
    </button>
  );
}
