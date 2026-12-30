import type { ReactNode } from "react";
import BrandName from "@/components/ui/BrandName";
import DevicePhoto from "@/features/admin/ui/DevicePhoto";
import { PhoneIcon } from "@/components/ui/icons";
import ColorTag from "@/features/admin/ColorTag";
import type { TradeInDraft } from "./exchange";
import { useColorPhoto } from "./useColorPhoto";

// L'appareil du client une fois choisi : sa photo dans la couleur choisie, sa marque, son modèle, et en dessous
// ce qui permet d'en changer.
export default function ChosenDevice({ draft, children }: { draft: TradeInDraft; children?: ReactNode }) {
  const photo = useColorPhoto(draft);
  if (!draft.model) return null;
  return (
    <article aria-label="Appareil choisi" className="flex flex-col items-center gap-1 rounded-lg border border-line bg-surface-2 p-3 text-center">
      <div className="relative h-32 w-full">
        {photo ? (
          <DevicePhoto name={draft.model.name} src={photo} alt="" sizes="(min-width: 640px) 20rem, 80vw" />
        ) : (
          <PhoneIcon className="absolute inset-0 m-auto h-20 w-auto text-ink-muted/40" />
        )}
      </div>
      <p className="card-brand">
        <BrandName name={draft.model.brand} />
      </p>
      <p className="font-display text-lg font-bold">{draft.model.name}</p>
      {/* Au comptoir, la couleur se lit et se change juste en dessous : l'étiquette ne sert qu'à une reprise déjà enregistrée. */}
      {children ? null : <ColorTag color={draft.variant.options.Couleur} />}
      {children}
    </article>
  );
}
