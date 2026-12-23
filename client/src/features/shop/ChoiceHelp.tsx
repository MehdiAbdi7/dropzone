import { InstagramIcon, PhoneIcon } from "@/components/ui/icons";
import { STORE_INFO } from "@/config/storeInfo";
import CategoryArt from "@/features/categories/CategoryArt";
import NeonLines from "@/features/home/NeonLines";
import { telHref } from "@/lib/phone";
import type { Category, ProductKind } from "@/types/api";

// Ce qu'on dit au client qui ne sait pas quoi choisir, selon le rayon. `phone` : le numéro du magasin qui s'en occupe.
function helpFor(kind: ProductKind) {
  if (kind === "laptop") {
    return { text: "Dites-nous ce que vous ferez de votre PC et votre budget : on vous oriente vers le bon modèle.", phone: STORE_INFO.phones.laptops };
  }
  if (kind === "accessory") {
    return { text: "Donnez-nous le modèle de votre appareil : on vérifie avec vous que l'accessoire lui va.", phone: STORE_INFO.phones.smartphones };
  }
  return { text: "Dites-nous votre usage et votre budget : on vous oriente vers le bon modèle, neuf ou d'occasion.", phone: STORE_INFO.phones.smartphones };
}

// Ce que le bloc lit d'un rayon : sa sorte et sa composition de photos.
export type ShelfArt = Pick<Category, "kind" | "photos" | "fallbackImage">;

// Sous les séries d'un rayon (23/12, demande de Mehdi : un grand vide jusqu'au pied de page). Sur ordinateur, le bloc prend
// toute la hauteur qui reste (`flex-1`) : une marque avec une seule série n'a pas plus de vide qu'une autre. Sur téléphone et
// tablette, les photos au-dessus et le texte centré dessous. Sans cadre et bien espacé, comme le hero : dans un cadre, il
// passait pour une carte de plus. La page doit être en `fill` (ShopBackdrop).
export default function ChoiceHelp({ category }: { category: ShelfArt }) {
  const { text, phone } = helpFor(category.kind);
  return (
    <section aria-labelledby="choice-help" className="mt-6 mb-10 grid gap-6 max-lg:text-center lg:mt-12 lg:max-h-[34rem] lg:min-h-[23rem] lg:flex-1 lg:grid-cols-2 lg:items-center lg:gap-12">
      {/* Le cadre 5/4 du hero : les néons entourent le socle aux mêmes proportions, à toutes les hauteurs. */}
      <div aria-hidden="true" className="relative h-[min(17.5rem,76vw)] [container-type:size] md:h-96 lg:h-full">
        <div className="absolute inset-0 grid place-items-center">
          <div className="stage stage-quiet w-[min(94cqw,120cqh)] lg:w-[min(80cqw,120cqh)]">
            <NeonLines id="aide" halo />
            <CategoryArt category={category} fill={0.82} sizes="460px" />
          </div>
        </div>
      </div>
      <div className="space-y-6 lg:space-y-8">
        <div className="space-y-4">
          <h2 id="choice-help" className="scroll-mt-72 text-3xl md:text-4xl xl:text-5xl">
            Vous <span className="text-blue">hésitez</span> <span className="text-red">encore ?</span>
          </h2>
          <p className="max-w-md text-ink-muted max-lg:mx-auto md:text-lg">{text}</p>
        </div>
        <div className="flex flex-wrap gap-3 max-lg:justify-center max-sm:flex-col">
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
      </div>
    </section>
  );
}
