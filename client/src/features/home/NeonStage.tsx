import type { ReactNode } from "react";
import PageTitle from "@/components/ui/PageTitle";
import NeonFrame from "./NeonFrame";
import RisingSubtitle from "./RisingSubtitle";

// Le décor des pages « simples » : connexion, suivi, panier, mentions, conditions (03/12). Les néons de l'accueil autour de leur bloc
// (NeonFrame, 30/12), le titre et le contenu au centre (un peu au-dessus quand il y a un titre). Le fond passe sous l'en-tête
// (`-mt-header`), comme sur l'accueil.
// La section remplit au moins l'écran : le pied de page n'apparaît qu'en défilant. Sur téléphone et tablette, sa hauteur
// est celle de la fenêtre mesurée à l'ouverture (`--view-h`, ScreenFitScript) : pas d'unité de hauteur d'écran, qui bouge
// quand la barre d'adresse se replie. Le contenu est au milieu, entre l'en-tête et la barre du bas (23/12).
export default function NeonStage({ title, intro, children }: { title?: string; intro?: string; children: ReactNode }) {
  return (
    <div className="page-backdrop relative isolate -mt-header flex min-h-[calc(var(--view-h,768)*1px)] flex-col overflow-clip pt-header lg:min-h-svh">
      <NeonFrame id="stage" />
      {/* En bas sur téléphone et tablette : la place de la barre de navigation. */}
      <div className={`container-page relative flex flex-1 flex-col items-center justify-center gap-6 max-lg:pb-[calc(5.5rem+env(safe-area-inset-bottom))] ${title ? "pt-6 lg:pb-28" : "pt-3 lg:py-5"}`}>
        {title ? (
          // Sur téléphone et tablette, la place des néons au-dessus et de chaque côté.
          <header className="max-w-3xl space-y-2 text-center max-sm:px-9 max-sm:pt-6 sm:max-lg:px-10">
            <PageTitle title={title} />
            {intro ? <RisingSubtitle className="text-ink-muted" text={intro} /> : null}
          </header>
        ) : null}
        {children}
      </div>
    </div>
  );
}
