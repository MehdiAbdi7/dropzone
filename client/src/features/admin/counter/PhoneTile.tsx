import type { ReactNode } from "react";
import StandPhoto from "@/components/ui/StandPhoto";
import { useRealSize } from "@/features/admin/ui/DevicePhoto";
import ScanArt from "./ScanArt";

// Un appareil d'un échange, le même cadre des deux côtés : sa photo sur un socle, son nom, son prix, ses boutons.
// `row` : à partir de deux appareils d'un côté, chacun devient une ligne, pour que cinq tiennent sans se serrer.
export default function PhoneTile({
  label,
  image,
  empty,
  name,
  subtitle,
  row = false,
  children,
  actions,
}: {
  label: string;
  image: string | null;
  // Rien de choisi : le viseur, sans socle.
  empty?: "scan" | "device";
  // Absent d'une case vide : ses boutons disent quoi faire.
  name?: string;
  subtitle?: ReactNode;
  row?: boolean;
  // Le prix, et ce qui se change sur place (quantité, prix accordé).
  children?: ReactNode;
  actions: ReactNode;
}) {
  const size = useRealSize(name);
  return (
    <article aria-label={label} className="phone-tile" data-row={row}>
      <div className="phone-tile-art">
        {empty ? (
          <ScanArt kind={empty} />
        ) : (
          // Choisi mais sans photo : le dessin d'un téléphone tient sa place sur le socle.
          <StandPhoto offline size={size} src={image ?? "/products/phone.svg"} alt="" sizes={row ? "96px" : "(min-width: 1024px) 24vw, 80vw"} />
        )}
      </div>
      {name ? (
        <div className="phone-tile-text">
          <p className="phone-tile-name">{name}</p>
          {subtitle ? <div className="text-xs text-ink-muted">{subtitle}</div> : null}
          {children}
        </div>
      ) : null}
      <div className="phone-tile-actions">{actions}</div>
    </article>
  );
}
