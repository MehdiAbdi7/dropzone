import { InstagramIcon, PhoneIcon } from "@/components/ui/icons";
import { STORE_INFO } from "@/config/storeInfo";
import CategoryArt from "@/features/categories/CategoryArt";
import NeonLines from "@/features/home/NeonLines";
import { telHref } from "@/lib/phone";
import type { Category, ProductKind } from "@/types/api";

// Ce qu'on dit au client qui ne sait pas quoi choisir, selon le rayon. `phone` : le numéro du magasin qui s'en occupe.
export function helpFor(kind: ProductKind) {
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

// Sous les séries d'un rayon (23/12, demande de Mehdi : un grand vide jusqu'au pied de page). Le bloc prend toute la hauteur
// qui reste (`flex-1`) : une marque avec une seule série n'a pas plus de vide qu'une autre. Ordinateur seulement : ailleurs,
// le pied de page suit directement la liste et donne déjà les deux numéros. Sans cadre et bien espacé, comme le hero : dans
// un cadre, il passait pour une carte de plus, collée entre les séries et le pied de page. La page doit être en `fill` (ShopBackdrop).
export default function ChoiceHelp({ category }: { category: ShelfArt }) {
  const { text, phone } = helpFor(category.kind);
  return (
    <section aria-labelledby="choice-help" className="mt-12 mb-10 hidden max-h-[34rem] min-h-[23rem] flex-1 grid-cols-2 items-center gap-12 lg:grid">
      {/* Le cadre 5/4 du hero : les néons entourent le socle aux mêmes proportions, à toutes les hauteurs. */}
      <div aria-hidden="true" className="relative h-full [container-type:size]">
        <div className="absolute inset-0 grid place-items-center">
          <div className="stage stage-quiet w-[min(80cqw,120cqh)]">
            <NeonLines id="aide" halo />
            <CategoryArt category={category} fill={0.82} sizes="420px" />
          </div>
        </div>
      </div>
      <div className="space-y-8">
        <div className="space-y-4">
          <h2 id="choice-help" className="scroll-mt-72 text-4xl xl:text-5xl">
            Vous <span className="text-blue">hésitez</span> <span className="text-red">encore ?</span>
          </h2>
          <p className="max-w-md text-lg text-ink-muted">{text}</p>
        </div>
        <div className="flex flex-wrap gap-3">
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
