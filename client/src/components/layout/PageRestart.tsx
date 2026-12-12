"use client";

import { Fragment, useEffect, useState, type ReactNode } from "react";
import { isCurrentPage } from "@/lib/pageRestart";

// Recliquer sur le lien de la page affichée la fait repartir du début (03/12, demande de Mehdi) : Next.js ne fait rien dans
// ce cas. On remonte en haut et on remonte la page à neuf (nouvelle `key`) : ses onglets, ses saisies et ses fenêtres
// reviennent à leur état d'arrivée, sans recharger le site. Seuls comptent les liens des barres de navigation, marquées
// `data-restart` : dans le contenu, recliquer sur le choix déjà fait (une couleur) ne doit rien effacer.
export default function PageRestart({ children }: { children: ReactNode }) {
  const [round, setRound] = useState(0);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) {
        return;
      }
      const link = event.target.closest<HTMLAnchorElement>("[data-restart] a[href]");
      if (!link || link.target === "_blank" || !isCurrentPage(link.href, window.location.href)) {
        return;
      }
      // Après le clic : le lien et les autres gestionnaires finissent leur travail d'abord.
      setTimeout(() => {
        window.scrollTo(0, 0);
        // Au back-office sur ordinateur, c'est la page qui défile dans sa feuille, pas la fenêtre (12/12).
        document.getElementById("contenu")?.scrollTo(0, 0);
        setRound((value) => value + 1);
      }, 0);
    }
    // En phase de capture : le clic est vu même si un composant arrête sa propagation.
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return <Fragment key={round}>{children}</Fragment>;
}
