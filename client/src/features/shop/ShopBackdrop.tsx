import type { ReactNode } from "react";
import { NeonSides, fadeToward } from "@/features/home/NeonLines";

// Le fond des pages du parcours d'achat (25/11, demande de Mehdi : le haut de page était vide) : sur
// ordinateur, les traits de néon de l'accueil dans les marges, en
// fondu vers le contenu. Les traits ne passent jamais sous le contenu : chaque bande a la largeur de
// la marge libre à côté de lui (`contentMax` = largeur du contenu de la page, plus 60 px d'air), et
// aucune sous cette largeur (même règle que « Notre sélection » de l'accueil). Le fond passe sous l'en-tête (03/12).
export default function ShopBackdrop({
  contentMax,
  top = false,
  fill = false,
  children,
}: {
  contentMax: number;
  top?: boolean;
  fill?: boolean;
  children: ReactNode;
}) {
  const width = `max(0px, calc((100vw - ${contentMax / 16}rem - 60px) / 2))`;
  return (
    <div className="page-backdrop relative -mt-header flex flex-col pt-header lg:min-h-svh">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <div className="absolute inset-y-0 left-0 hidden overflow-hidden lg:block" style={{ width, ...fadeToward("right") }}>
          <NeonSides id="shop-left" side="left" />
        </div>
        <div className="absolute inset-y-0 right-0 hidden overflow-hidden lg:block" style={{ width, ...fadeToward("left") }}>
          <NeonSides id="shop-right" side="right" />
        </div>
      </div>
      {/* Une page courte (les catégories) se place un peu au-dessus du centre ; `top` la garde en haut. `fill` : le contenu
          s'étire jusqu'au pied de page, pour un bloc qui occupe la place qui reste (ChoiceHelp). */}
      <div className={`relative z-10 flex flex-1 flex-col ${top || fill ? "" : "justify-center lg:pb-52"}`}>
        <div className={fill ? "flex w-full flex-1 flex-col" : "w-full"}>{children}</div>
      </div>
    </div>
  );
}
