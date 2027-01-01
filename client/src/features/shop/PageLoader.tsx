"use client";

import { isBrowseSwitch } from "@/features/categories/tiles";
import { usePathname, useSearchParams } from "next/navigation";
import { type ReactNode, type RefObject, Suspense, useEffect, useLayoutEffect, useRef } from "react";
import { isAuthFlip, isSwitchWithinPath } from "./pageTransitionRules";

// Le temps minimal à l'écran : une page déjà prête ne doit pas donner un éclair.
const MIN_MS = 320;
// Un passage annulé ou sans réseau : la roue ne reste jamais.
const MAX_MS = 8000;

// Le décor reste à l'écran et seul son contenu change : d'une marque à une autre dans la Boutique, de la connexion à l'inscription.
const staysInPlace = (from: string, to: string) => isBrowseSwitch(from, to) || isAuthFlip(from, to);

// Au back-office, la roue ne couvre que la feuille de la page : la barre du haut, la barre latérale et la barre du bas restent visibles
// et utilisables (29/12, demande de Mehdi). Ailleurs, tout l'écran.
function fitToSheet(element: HTMLElement, destination: string) {
  element.removeAttribute("style");
  const sheet = destination.startsWith("/admin") ? document.querySelector(".admin-sheet") : null;
  if (!sheet) return;
  const box = sheet.getBoundingClientRect();
  const barBottom = document.querySelector(".admin-topbar")?.getBoundingClientRect().bottom ?? 0;
  Object.assign(element.style, {
    // Sur téléphone la feuille défile sous la barre du haut : la roue s'arrête à la barre, et au bas de l'écran.
    top: `${Math.max(box.top, barBottom)}px`,
    left: `${box.left}px`,
    right: `${document.documentElement.clientWidth - box.right}px`,
    bottom: `${Math.max(0, window.innerHeight - box.bottom)}px`,
    borderRadius: getComputedStyle(sheet).borderRadius,
  });
}

// Le passage d'une page à l'autre (26/12, demande de Mehdi : « ça freeze un peu sur mobile »). Avant, toute la page quittée
// était recopiée puis animée pendant que la nouvelle se construisait. Maintenant une roue se pose au toucher, et s'efface
// quand la nouvelle page est prête. Elle tourne par la carte graphique : elle ne s'arrête pas quand le téléphone est occupé.
export default function PageLoader({ children }: { children: ReactNode }) {
  const overlay = useRef<HTMLDivElement>(null);
  const startedAt = useRef(0);
  const safety = useRef(0);

  useEffect(() => {
    let path = window.location.pathname;

    function show(destination: string) {
      const element = overlay.current;
      if (!element) return;
      fitToSheet(element, destination);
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
      if (staysInPlace(current.pathname, destination.pathname)) return;
      if (destination.pathname !== current.pathname || isSwitchWithinPath(current, destination)) show(destination.pathname);
    }

    // Le bouton « retour » : l'adresse est déjà la nouvelle.
    function onPopState() {
      if (window.location.pathname !== path && !staysInPlace(path, window.location.pathname)) show(window.location.pathname);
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
        {/* Le logo et une barre aux couleurs de la marque, qui file dessous (29/12, demande de Mehdi : la roue seule faisait pauvre). */}
        <span className="page-loader-mark" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element -- un SVG déjà en cache par l'écran d'ouverture, sans redimensionnement. */}
          <img src="/logo-dropzone.svg" alt="" width={1480} height={420} className="page-loader-logo" />
          <span className="page-loader-track">
            <span className="page-loader-fill" />
          </span>
        </span>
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
