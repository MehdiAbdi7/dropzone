import StandPhoto from "@/components/ui/StandPhoto";
import { DEALS_STAGE } from "@/features/home/homeContent";
import NeonLines from "@/features/home/NeonLines";
import StageBanner from "@/features/home/StageBanner";

// La série choisie n'a rien dans ces filtres (24/12, demandes de Mehdi : le dire clairement, aux couleurs de DropZone, sans effet de
// vide). Le même bandeau que « Vous hésitez encore ? » juste en dessous, avec le plus beau modèle de la série sur son socle.
export default function EmptySeries({
  title,
  accent,
  note,
  image,
  onSeries,
  onOthers,
}: {
  title: string;
  accent: string;
  note: string | null;
  image: string | null;
  // Toute la série, sans les filtres ; ou les autres séries, avec eux.
  onSeries: () => void;
  onOthers: () => void;
}) {
  return (
    <section aria-labelledby="results-title" className="shop-results">
      <div className="empty-series">
        <StageBanner
          titleId="results-title"
          eyebrow="L'arrivage DropZone"
          title={title}
          accent={accent}
          text={`${note ? `${note} ` : ""}Notre stock change au fil des arrivages. Regardez toute la série, ou une autre\u00a0: votre prochain appareil est peut-être déjà là.`}
          action={
            <div className="flex flex-wrap gap-3 max-md:justify-center max-sm:flex-col">
              <button type="button" className="btn btn-primary" onClick={onSeries}>
                Voir toute la série
              </button>
              <button type="button" className="btn btn-secondary" onClick={onOthers}>
                Les autres séries
              </button>
            </div>
          }
          stage={
            <div className={`stage ${DEALS_STAGE}`} aria-hidden="true">
              <NeonLines id="serie-vide" halo />
              <StandPhoto src={image} alt="" sizes="380px" eager />
            </div>
          }
        />
      </div>
    </section>
  );
}
