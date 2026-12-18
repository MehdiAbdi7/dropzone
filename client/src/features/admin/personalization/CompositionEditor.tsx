"use client";

import SlotRow from "@/features/admin/SlotRow";
import StageEditor from "@/features/admin/StageEditor";
import { compositionDevices } from "@/features/categories/art";
import type { CategoryPhoto } from "@/types/api";

// Une composition de photos sur le socle, pour la tuile d'une catégorie (11/11) ou d'un type d'accessoires (18/12) :
// l'éditeur à gauche, les photos à droite. `stage` : « category-<id> » ou « type-<id> ».
export const MAX_PHOTOS = 6;

// Le premier emplacement libre (« extra-2 » si extra-1 et extra-3 sont pris), ou null s'il n'y en a plus.
function firstFreeSlot(taken: string[]): string | null {
  for (let n = 1; n <= MAX_PHOTOS; n++) {
    if (!taken.includes(`extra-${n}`)) {
      return `extra-${n}`;
    }
  }
  return null;
}

const photoLabel = (slot: string) => `Photo ${slot.slice("extra-".length)}`;

export default function CompositionEditor({ stage, photos, emptyHint }: { stage: string; photos: CategoryPhoto[]; emptyHint: string }) {
  const taken = photos.map((photo) => photo.slot);
  const free = firstFreeSlot(taken);
  const slots = [...taken, ...(free ? [free] : [])];
  const urls = Object.fromEntries(photos.map((photo) => [photo.slot, photo.url]));

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="space-y-3">
        {/* `key` : l'éditeur repart de ce que dit l'API quand les photos ou leurs places changent. */}
        <div className="rounded-2xl bg-surface-2 p-4">
          <StageEditor key={JSON.stringify(photos)} stage={stage} devices={compositionDevices(photos)} fixed={[]} decor={false} stand nameOf={photoLabel} />
        </div>
        {photos.length === 0 ? <p className="text-sm text-ink-muted">{emptyHint}</p> : null}
      </div>
      <ul className="grid content-start gap-3">
        {slots.map((slot) => (
          <li key={slot}>
            <SlotRow stage={stage} slot={slot} label={photoLabel(slot)} url={urls[slot] ?? null} canRename={false} />
          </li>
        ))}
      </ul>
    </div>
  );
}
