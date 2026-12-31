import type { ReactNode } from "react";
import RiseOnView from "./RiseOnView";
import RisingSubtitle from "./RisingSubtitle";
import RisingWords from "./RisingWords";

// Un bandeau : le texte à gauche, des appareils sur leur socle à droite ; l'un sous l'autre sur téléphone. Le même pour les occasions
// de l'accueil et pour « Vous hésitez encore ? » de la Boutique (24/12, demande de Mehdi). La carte du site, comme la capsule des
// garanties sous le hero (22/12) : même fond, même bord, mêmes néons de coin.
export default function StageBanner({
  titleId,
  eyebrow,
  title,
  accent,
  text,
  action,
  stage,
}: {
  // L'adresse du titre dans la page (« #deals-title »).
  titleId: string;
  eyebrow: string;
  title: string;
  // La fin du titre, en rouge.
  accent: string;
  text: string;
  action: ReactNode;
  stage: ReactNode;
}) {
  // Les mots montent les uns après les autres (20/12) : ceux du surtitre, puis ceux du titre.
  const titleFrom = eyebrow.split(" ").length;
  return (
    <div className="card neon-deco relative grid items-center gap-6 overflow-hidden rounded-[var(--radius-block)] px-6 py-8 sm:px-10 md:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] md:py-6">
      <RiseOnView className="relative z-10 space-y-4 text-center lg:text-left">
        <p className="text-sm font-bold tracking-[0.14em] text-red-ink uppercase">
          <span className="sr-only">{eyebrow}</span>
          <RisingWords text={eyebrow} />
        </p>
        <h2 id={titleId} aria-label={`${title} ${accent}`} className="text-3xl text-balance sm:text-4xl">
          <RisingWords text={title} from={titleFrom} /> <RisingWords text={accent} from={titleFrom + title.split(" ").length} className="text-red" />
        </h2>
        <RisingSubtitle className="mx-auto max-w-md text-balance text-ink-muted [--rise-start:0.85s] lg:mx-0" text={text} />
        <div className="hero-reveal [--reveal-order:1]">{action}</div>
      </RiseOnView>
      {stage}
    </div>
  );
}
