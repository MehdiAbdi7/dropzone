import type { ReactNode } from "react";
import { EXPORT_LOGO } from "./excelTheme";

// Le papier d'un tableau : A4 couché, avec le numéro de page. Écrit pour TOUT le document et non comme une page nommée (`page:
// history`, retirée le 25/12) : le moindre élément invisible avant la feuille, une extension du navigateur par exemple,
// recevait alors une page debout à lui, blanche, avant le tableau.
const LANDSCAPE_PAGE = `@page { size: A4 landscape; margin: 12mm 10mm 14mm; @bottom-right { content: "Page " counter(page) " sur " counter(pages); font-size: 8pt; color: #555; } }`;

// À appeler à l'ouverture de la fenêtre d'export : l'impression s'ouvre dans le clic, sans attendre le logo.
export const preloadPaperLogo = () => {
  new Image().src = EXPORT_LOGO;
};

// Une feuille du back-office, à poser dans `PrintCopy`. Le dessin : styles/paper.css.
export function Paper({ children }: { children: ReactNode }) {
  return (
    <article className="history-sheet paper">
      <style>{LANDSCAPE_PAGE}</style>
      {children}
    </article>
  );
}

// Le bandeau bleu nuit avec le logo.
export function PaperBanner({ title, children, aside }: { title: string; children: ReactNode; aside?: string }) {
  return (
    <header className="paper-banner">
      {/* Déjà chargé (preloadPaperLogo) : next/image le demanderait trop tard pour l'impression. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={EXPORT_LOGO} alt="DropZone" decoding="sync" />
      <div className="min-w-0 flex-1">
        <h1>{title}</h1>
        {children}
      </div>
      {aside ? <p className="shrink-0">{aside}</p> : null}
    </header>
  );
}
