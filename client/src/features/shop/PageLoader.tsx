"use client";

import { isBrowseSwitch } from "@/features/categories/tiles";
import { usePathname, useSearchParams } from "next/navigation";
import { type ReactNode, type RefObject, Suspense, useEffect, useLayoutEffect, useRef } from "react";
import { isSwitchWithinPath } from "./pageTransitionRules";

// Le temps minimal à l'écran : une page déjà prête ne doit pas donner un éclair.
const MIN_MS = 320;
// Un passage annulé ou sans réseau : la roue ne reste jamais.
const MAX_MS = 8000;

// Le passage d'une page à l'autre (26/12, demande de Mehdi : « ça freeze un peu sur mobile »). Avant, toute la page quittée
// était recopiée puis animée pendant que la nouvelle se construisait. Maintenant une roue se pose au toucher, et s'efface
// quand la nouvelle page est prête. Elle tourne par la carte graphique : elle ne s'arrête pas quand le téléphone est occupé.
export default function PageLoader({ children }: { children: ReactNode }) {
  const overlay = useRef<HTMLDivElement>(null);
  const startedAt = useRef(0);
  const safety = useRef(0);

  useEffect(() => {
    let path = window.location.pathname;

    function show() {
      const element = overlay.current;
      if (!element) return;
      element.dataset.state = "on";
      startedAt.current = performance.now();
      window.clearTimeout(safety.current);
      safety.current = window.setTimeout(() => {
        element.dataset.state = "off";
      }, MAX_MS);
    }

    // Seulement un lien qui mène à une autre page du site, ouvert ici.
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const destination = new URL(link.href, window.location.href);
      const current = new URL(window.location.href);
      if (destination.origin !== current.origin) return;
      path = destination.pathname;
      // D'une marque à une autre, la Boutique reste sur place (isBrowseSwitch).
      if (isBrowseSwitch(current.pathname, destination.pathname)) return;
      if (destination.pathname !== current.pathname || isSwitchWithinPath(current, destination)) show();
    }

    // Le bouton « retour » : l'adresse est déjà la nouvelle.
    function onPopState() {
      if (window.location.pathname !== path && !isBrowseSwitch(path, window.location.pathname)) show();
      path = window.location.pathname;
    }

    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      window.clearTimeout(safety.current);
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  return (
    <>
      <Suspense fallback={null}>
        <RouteReady overlay={overlay} startedAt={startedAt} />
      </Suspense>
      <div ref={overlay} className="page-loader" data-state="off" role="status">
        <span className="page-loader-ring" aria-hidden="true" />
        <span className="sr-only">Chargement de la page…</span>
      </div>
      {/* flex-1 flex-col (02/12) : ce conteneur est le seul entre le <body> (flex colonne) et les pages, dont le <main> fait
          flex-1 pour pousser le pied de page en bas de l'écran. */}
      <div className="flex flex-1 flex-col">{children}</div>
    </>
  );
}

// Quand l'adresse a changé, attend que la page soit dessinée (et non sa silhouette d'attente) pour effacer la roue.
function RouteReady({ overlay, startedAt }: { overlay: RefObject<HTMLDivElement | null>; startedAt: RefObject<number> }) {
  const routeKey = `${usePathname()}?${useSearchParams().toString()}`;

  useLayoutEffect(() => {
    const element = overlay.current;
    if (!element || element.dataset.state !== "on") return;
    let frame = 0;
    const check = () => {
      if (performance.now() - startedAt.current >= MIN_MS && !document.querySelector(".page-skeleton")) {
        element.dataset.state = "off";
        return;
      }
      frame = requestAnimationFrame(check);
    };
    frame = requestAnimationFrame(check);
    return () => cancelAnimationFrame(frame);
  }, [routeKey, overlay, startedAt]);

  return null;
}
