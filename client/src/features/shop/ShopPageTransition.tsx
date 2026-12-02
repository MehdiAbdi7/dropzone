"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { isBrowseSwitch } from "@/features/categories/tiles";
import { isSwitchWithinPath, pageMotion } from "./pageTransitionRules";
import {
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";

type Snapshot = {
  content: HTMLElement;
  top: number;
  left: number;
  width: number;
};

// Les pages sont rendues directement, hors de tout <Suspense>. Avant (11/11), le layout
// enveloppait tout dans <Suspense fallback={children}> à cause de useSearchParams : le
// serveur envoyait alors la page deux fois dans le HTML (deux <h1>, deux menus, HTML
// doublé). Seul RouteTransition, qui ne rend rien, lit maintenant les paramètres d'URL,
// dans son propre <Suspense>.
export default function ShopPageTransition({ children }: { children: ReactNode }) {
  const contentRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const snapshotRef = useRef<Snapshot | null>(null);

  useEffect(() => {
    const content = contentRef.current;
    if (!content) {
      return;
    }

    function saveCurrentPage() {
      const current = contentRef.current;
      if (!current) {
        return;
      }

      const page = current.querySelector<HTMLElement>("main#contenu") ?? current;
      const bounds = page.getBoundingClientRect();
      const clone = page.cloneNode(true) as HTMLElement;
      clone.setAttribute("aria-hidden", "true");
      clone.inert = true;
      // La copie ne garde aucun identifiant, le sien compris : pendant l'animation, la page n'a qu'un seul #contenu.
      clone.removeAttribute("id");
      clone.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
      snapshotRef.current = { content: clone, top: bounds.top, left: bounds.left, width: bounds.width };
    }

    function onClick(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }
      const link = target.closest<HTMLAnchorElement>("a[href]");
      if (!link || link.target === "_blank" || link.hasAttribute("download")) {
        return;
      }

      const destination = new URL(link.href, window.location.href);
      const current = new URL(window.location.href);
      const pathChanged = destination.pathname !== current.pathname;
      // Même chemin mais autre « page » : une couleur de fiche produit, un onglet de Commandes.
      const switchedWithinPath = isSwitchWithinPath(current, destination);
      if (destination.origin === current.origin && (pathChanged || switchedWithinPath)) {
        saveCurrentPage();
      }
    }

    function onSubmit() {
      saveCurrentPage();
    }

    function onPopState() {
      saveCurrentPage();
    }

    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  return (
    <>
      <Suspense fallback={null}>
        <RouteTransition contentRef={contentRef} layerRef={layerRef} snapshotRef={snapshotRef} />
      </Suspense>
      <div ref={layerRef} className="shop-transition-layer" aria-hidden="true" />
      {/* flex-1 flex-col (02/12) : ce conteneur est le seul entre le <body> (flex colonne) et les pages, dont le <main> fait
          flex-1 pour pousser le pied de page en bas de l'écran. Sans cela, `flex-1` ne servait à rien : sur une page courte,
          le pied de page remontait et laissait un vide dessous (visible sur ordinateur). */}
      <div ref={contentRef} className="flex flex-1 flex-col">
        {children}
      </div>
    </>
  );
}

// Joue l'animation quand l'adresse change. Ne rend rien.
function RouteTransition({
  contentRef,
  layerRef,
  snapshotRef,
}: {
  contentRef: RefObject<HTMLDivElement | null>;
  layerRef: RefObject<HTMLDivElement | null>;
  snapshotRef: RefObject<Snapshot | null>;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;
  const previousRouteRef = useRef(routeKey);
  const previousPathRef = useRef(pathname);

  useLayoutEffect(() => {
    if (previousRouteRef.current === routeKey) {
      return;
    }
    previousRouteRef.current = routeKey;

    const root = contentRef.current;
    const content = root?.querySelector<HTMLElement>("main#contenu") ?? root;
    const layer = layerRef.current;
    const snapshot = snapshotRef.current;
    snapshotRef.current = null;
    const previousPath = previousPathRef.current;
    const pathChanged = previousPath !== pathname;
    previousPathRef.current = pathname;
    // D'une marque à une autre (refonte du 12/11), la Boutique ne change pas de page : seules les séries
    // changent sur place. Pas de glissement (le cliché de la page, pris au clic, est jeté).
    if (isBrowseSwitch(previousPath, pathname)) {
      layer?.replaceChildren();
      return;
    }
    if (!snapshot && !pathChanged) {
      return;
    }
    if (!content || !layer || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      layer?.replaceChildren();
      return;
    }

    document.documentElement.classList.add("page-transitioning");
    document.body.classList.add("page-transitioning");

    // L'ancienne page s'efface pendant que la nouvelle arrive, sans attente (durées : pageMotion).
    const { enterMs, exitMs, shiftPx } = pageMotion(pathname);

    if (snapshot) {
      Object.assign(snapshot.content.style, {
        position: "absolute",
        top: `${snapshot.top}px`,
        left: `${snapshot.left}px`,
        width: `${snapshot.width}px`,
        margin: "0",
      });
      layer.replaceChildren(snapshot.content);

      const exitAnimation = snapshot.content.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: exitMs,
        easing: "ease-out",
        fill: "forwards",
      });
      exitAnimation.onfinish = () => layer.replaceChildren();
    }

    // Seulement l'opacité et le déplacement : le navigateur les anime sans recalculer la mise en page.
    const enterAnimation = content.animate(
      [
        { opacity: 0, transform: `translateX(${shiftPx}px)` },
        { opacity: 1, transform: "translateX(0)" },
      ],
      { duration: enterMs, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" },
    );
    enterAnimation.onfinish = () => {
      layer.replaceChildren();
      document.documentElement.classList.remove("page-transitioning");
      document.body.classList.remove("page-transitioning");
    };

    return () => {
      enterAnimation.cancel();
      layer.replaceChildren();
      document.documentElement.classList.remove("page-transitioning");
      document.body.classList.remove("page-transitioning");
    };
  }, [pathname, routeKey, contentRef, layerRef, snapshotRef]); // les refs ne changent jamais.

  return null;
}
