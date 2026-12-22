import type { CSSProperties } from "react";
import ProductImage from "@/components/ui/ProductImage";
import Spinner from "@/components/ui/Spinner";
import { Plinth } from "@/components/ui/StandPhoto";
import NeonLines from "./NeonLines";
import type { Box, StageDevice } from "./stageLayout";

// La place d'une photo sur le socle, en % du cadre (stageLayout.ts). En style plutôt qu'en
// classes Tailwind : depuis le 06/11, le gérant choisit ces nombres à la souris.
export function boxStyle(box: Box): CSSProperties {
  return { left: `${box.x}%`, bottom: `${box.y}%`, width: `${box.w}%`, zIndex: box.z };
}

// Le socle néon et ses appareils. Les appareils viennent de stageLayout.ts : les photos du
// gérant (back-office › Accueil), sinon les illustrations de départ. `children` : les
// poignées de l'éditeur du back-office, posées par-dessus le même décor.
// Le décor est décoratif (aria-hidden) : le texte à côté dit tout.
export default function DeviceStage({
  devices,
  id,
  className = "",
  urgent = false,
}: {
  devices: StageDevice[];
  id: string;
  className?: string;
  // Le socle en haut de l'accueil : ses photos se chargent avant le reste.
  urgent?: boolean;
}) {
  return (
    <div className={`stage ${className}`} aria-hidden="true">
      <StageDecor id={id} />
      {devices.map((device, order) => (
        <StageItem key={device.slot} device={device} urgent={urgent} order={order} />
      ))}
    </div>
  );
}

// Le socle pendant que l'API se réveille (06/11) : le même décor, avec une roue posée sur
// le socle à la place des appareils. Pas les dessins de départ : ils disparaîtraient dès
// l'arrivée des photos du gérant.
export function StageLoading({ id, className = "" }: { id: string; className?: string }) {
  return (
    <div className={`stage ${className}`} aria-hidden="true">
      <StageDecor id={id} />
      <div className="absolute inset-x-0 bottom-[38%] flex justify-center text-ink">
        <Spinner className="size-12 sm:size-14" />
      </div>
    </div>
  );
}

export function StageDecor({ id }: { id: string }) {
  return (
    <>
      <NeonLines id={id} halo />
      <div className="stage-halo" />
      <Plinth />
    </>
  );
}

// `object-bottom` : la photo se cale en bas de sa case carrée, donc l'objet pose sur le socle
// au lieu de flotter. Une photo (adresse https) n'a pas la marge intérieure des dessins.
// `order` : le rang de l'appareil, qui décale sa chute à l'ouverture du hero (hero-intro.css).
export function StageItem({ device, urgent = false, order = 0 }: { device: StageDevice; urgent?: boolean; order?: number }) {
  return (
    <div
      className={`stage-item [&_img]:object-bottom ${device.src.startsWith("http") ? "[&_img]:p-0" : ""}`}
      style={{ ...boxStyle(device.box), "--drop-order": order } as CSSProperties}
    >
      <ProductImage src={device.src} alt="" sizes="(min-width: 1024px) 400px, 50vw" urgent={urgent} />
    </div>
  );
}
