import type { ReactNode } from "react";
import PageTitle from "@/components/ui/PageTitle";
import { NeonSides } from "./NeonLines";
import RisingSubtitle from "./RisingSubtitle";

// Le décor des pages « simples » : connexion, suivi, mentions, conditions (03/12). Les halos du hero et ses traits de
// néon, rouges à gauche, bleus à droite (discrets sur téléphone), le titre et le contenu au centre (un peu au-dessus quand il y a un titre). Le fond passe sous
// l'en-tête (`-mt-header`), comme sur l'accueil. Sur une longue page, sur ordinateur, les traits restent à l'écran
// pendant la lecture (`sticky`, d'où `overflow-clip` et non `hidden`) au lieu de s'étirer sur toute la hauteur.
// La section remplit au moins l'écran : le pied de page n'apparaît qu'en défilant. Sur téléphone, une hauteur fixe
// (aucune unité de hauteur d'écran, elle bouge quand la barre d'adresse se replie).
export default function NeonStage({ title, intro, children }: { title?: string; intro?: string; children: ReactNode }) {
  return (
    <div className="page-backdrop relative -mt-header flex min-h-[48rem] flex-col overflow-clip pt-header lg:min-h-svh">
      {/* Adoucis : autour d'un formulaire ou d'un texte, les traits à pleine force attiraient l'œil. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-60">
        <div className="relative h-[44rem] max-h-full lg:sticky lg:top-0 lg:h-svh">
          <NeonSides id="stage" mobile />
        </div>
      </div>
      <div className={`container-page relative flex flex-1 flex-col items-center justify-center gap-6 ${title ? "pt-6 pb-12 lg:pb-28" : "py-5"}`}>
        {title ? (
          <header className="max-w-3xl space-y-2 text-center">
            <PageTitle title={title} />
            {intro ? <RisingSubtitle className="text-ink-muted" text={intro} /> : null}
          </header>
        ) : null}
        {children}
      </div>
    </div>
  );
}
