import type { ReactNode } from "react";
import { ArrowRightIcon } from "@/components/ui/icons";

// Une carte de la page Personnalisation (11/11, refaite le 23/12) : l'aperçu en grand, comme sur le site, puis le nom et
// l'état du réglage. Toute la carte est un bouton qui ouvre sa fenêtre (EditDialog), où se trouvent l'éditeur et les photos.
// L'éditeur n'est monté que fenêtre ouverte : la page reste légère.
export default function PersonalizationCard({
  title,
  text,
  meta,
  preview,
  onOpen,
}: {
  title: string;
  text: string;
  // L'état en deux mots : « 3 photos », « Les dessins de départ ».
  meta: string;
  preview: ReactNode;
  onOpen: () => void;
}) {
  return (
    <button type="button" onClick={onOpen} className="card flex w-full flex-col overflow-hidden text-left">
      <span className="relative block aspect-[16/10] w-full overflow-hidden bg-surface-2">{preview}</span>
      <span className="flex items-center gap-3 p-4">
        <span className="min-w-0 flex-1">
          <span className="admin-title block font-display text-base font-bold">{title}</span>
          <span className="block text-sm text-ink-muted">{text}</span>
        </span>
        <span className="tone-pill shrink-0" data-tone="blue">
          {meta}
        </span>
        <ArrowRightIcon size={18} className="shrink-0 text-ink-muted" />
      </span>
    </button>
  );
}
