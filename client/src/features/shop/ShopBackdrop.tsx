import type { ReactNode } from "react";
import NeonFrame from "@/features/home/NeonFrame";

// Le fond des pages du parcours d'achat (25/11) : les néons de l'accueil autour du bloc de la page (NeonFrame, 30/12), jamais sous le
// contenu. Il passe sous l'en-tête (03/12).
export default function ShopBackdrop({
  top = false,
  fill = false,
  children,
}: {
  top?: boolean;
  fill?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="page-backdrop relative isolate overflow-x-clip -mt-header flex flex-col pt-header lg:min-h-svh">
      <NeonFrame id="shop" />
      {/* Une page courte (les catégories) se place un peu au-dessus du centre ; `top` la garde en haut. `fill` : le contenu
          s'étire jusqu'au pied de page, pour un bloc qui occupe la place qui reste (ChoiceHelp). */}
      <div className={`relative z-10 flex flex-1 flex-col ${top || fill ? "" : "justify-center lg:pb-52"}`}>
        <div className={fill ? "flex w-full flex-1 flex-col" : "w-full"}>{children}</div>
      </div>
    </div>
  );
}
