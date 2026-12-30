import { InstagramIcon, PhoneIcon } from "@/components/ui/icons";
import { STORE_INFO } from "@/config/storeInfo";
import CategoryArt from "@/features/categories/CategoryArt";
import { DEALS_STAGE } from "@/features/home/homeContent";
import NeonLines from "@/features/home/NeonLines";
import StageBanner from "@/features/home/StageBanner";
import { telHref } from "@/lib/phone";
import type { Category, ProductKind } from "@/types/api";

// Ce qu'on dit au client qui ne sait pas quoi choisir, selon le rayon. `phone` : le numéro du magasin qui s'en occupe.
function helpFor(kind: ProductKind) {
  if (kind === "laptop") {
    return { text: "Dites-nous ce que vous ferez de votre PC et votre budget\u00a0: on vous oriente vers le bon modèle.", phone: STORE_INFO.phones.laptops };
  }
  if (kind === "accessory") {
    return { text: "Donnez-nous le modèle de votre appareil\u00a0: on vérifie avec vous que l'accessoire lui va.", phone: STORE_INFO.phones.smartphones };
  }
  return { text: "Dites-nous votre usage et votre budget\u00a0: on vous oriente vers le bon modèle, neuf ou d'occasion.", phone: STORE_INFO.phones.smartphones };
}

// Ce que le bloc lit d'un rayon : sa sorte et sa composition de photos.
export type ShelfArt = Pick<Category, "kind" | "photos" | "fallbackImage">;

// Sous les séries ou les résultats d'un rayon (23/12, demande de Mehdi : un grand vide jusqu'au pied de page). Le même bandeau que les
// occasions de l'accueil (24/12, demande de Mehdi), avec les photos du rayon. Sur téléphone, plus d'air autour du texte et des néons,
// qui touchaient presque les boutons (30/12, demande de Mehdi).
export default function ChoiceHelp({ category }: { category: ShelfArt }) {
  const { text, phone } = helpFor(category.kind);
  return (
    <section aria-labelledby="choice-help" className="choice-help max-md:[&>.card]:gap-14 max-md:[&>.card]:py-12">
      <StageBanner
        titleId="choice-help"
        eyebrow="Un conseil avant de choisir"
        title="Vous hésitez"
        accent={"encore\u00a0?"}
        text={text}
        action={
          <div className="flex flex-wrap gap-3 max-lg:justify-center max-md:pt-3 max-sm:flex-col">
            <a href={telHref(phone)} className="btn btn-primary">
              <PhoneIcon size={18} />
              <span>
                Appeler le <span className="whitespace-nowrap tabular-nums">{phone}</span>
              </span>
            </a>
            <a href={STORE_INFO.instagram} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
              <InstagramIcon size={18} />
              Nous écrire
            </a>
          </div>
        }
        stage={
          <div className={`stage ${DEALS_STAGE}`} aria-hidden="true">
            <NeonLines id="aide" halo />
            <CategoryArt category={category} fill={0.82} sizes="380px" />
          </div>
        }
      />
    </section>
  );
}
