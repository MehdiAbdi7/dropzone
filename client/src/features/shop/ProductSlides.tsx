"use client";

import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { itemsOf, PER_PAGE, pagesOf } from "./results";

const pagesIn = (track: HTMLElement) => track.children as HTMLCollectionOf<HTMLElement>;
const leftOf = (track: HTMLElement, page: number) => pagesIn(track)[page - 1].offsetLeft - pagesIn(track)[0].offsetLeft;

// La page sur laquelle la rangée est arrêtée, ou la plus proche pendant qu'elle glisse.
const pageAt = (track: HTMLElement) => (track.children.length > 1 ? Math.round(track.scrollLeft / leftOf(track, 2)) + 1 : 1);

// Les produits 4 par 4, sur une rangée qui glisse sur le côté (24/12, demande de Mehdi : tout sur un écran, sans défiler) : au doigt,
// aux flèches, aux numéros. Sur téléphone, deux rangées de deux. Le navigateur fait le glissement (scroll-snap, shop-filters.css).
// Chaque page a sa place dans la rangée, mais seules celle qu'on voit et ses voisines ont leurs cartes : 10 000 produits ne font
// jamais plus de 24 cartes. `key` : à donner par la liste, une autre recherche repart sans glisser.
export default function ProductSlides<T extends { slug: string }>({
  items,
  page: wanted,
  size = PER_PAGE,
  still = false,
  onPage,
  children,
}: {
  items: T[];
  page: number;
  // Combien par page : moins que 4 quand une carte prend la place de deux ou de toute la rangée.
  size?: number;
  // Cette page-ci arrive sans glisser.
  still?: boolean;
  onPage: (page: number) => void;
  children: (item: T) => ReactNode;
}) {
  const { page, pages } = pagesOf(items.length, wanted, size);
  const [near, setNear] = useState(page);
  const track = useRef<HTMLDivElement>(null);
  const width = useRef(0);
  // La rangée glisse vers la page demandée par un bouton. Tant qu'elle n'y est pas, ses arrêts ne comptent pas : sur un appareil
  // lent, elle semblait arrêtée en route et repartait en arrière.
  const gliding = useRef(false);
  // La page vient du doigt : la rangée y est déjà.
  const byHand = useRef(false);
  const settling = useRef<number | undefined>(undefined);

  // À l'ouverture et quand la largeur change : la rangée se cale sur la page, sans glisser.
  useLayoutEffect(() => {
    const element = track.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      if (element.clientWidth === width.current) return;
      width.current = element.clientWidth;
      element.scrollTo({ left: leftOf(element, page), behavior: "instant" });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [page]);

  // Un bouton demande une page : la rangée y glisse. De loin, elle part de la page d'à côté : on ne traverse pas des pages vides.
  useLayoutEffect(() => {
    const element = track.current;
    if (!element || width.current === 0) return;
    if (byHand.current) {
      byHand.current = false;
      return;
    }
    window.clearTimeout(settling.current);
    gliding.current = true;
    const from = pageAt(element);
    const calm = still || matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!calm && Math.abs(page - from) > 1) element.scrollTo({ left: leftOf(element, page > from ? page - 1 : page + 1), behavior: "instant" });
    element.scrollTo({ left: leftOf(element, page), behavior: calm ? "instant" : "smooth" });
  }, [page, still]);

  useEffect(() => () => window.clearTimeout(settling.current), []);

  // Au doigt, la rangée décide : les cartes d'à côté arrivent pendant le geste, l'adresse suit une fois la rangée arrêtée.
  function follow() {
    const element = track.current;
    if (!element) return;
    const at = pageAt(element);
    setNear(at);
    if (gliding.current) {
      gliding.current = Math.abs(element.scrollLeft - leftOf(element, page)) > 2;
      return;
    }
    window.clearTimeout(settling.current);
    settling.current = window.setTimeout(() => {
      if (at === page) return;
      byHand.current = true;
      onPage(at);
    }, 150);
  }
  function takeOver() {
    gliding.current = false;
  }

  return (
    <div ref={track} onScroll={follow} onPointerDown={takeOver} onWheel={({ deltaX, deltaY }) => Math.abs(deltaX) > Math.abs(deltaY) && takeOver()} data-wide={size === PER_PAGE / 2 ? "" : undefined} className="product-slides scrollbar-hide">
      {Array.from({ length: pages }, (_, index) => index + 1).map((one) => (
        <ul key={one} inert={one !== near} data-current={one === near ? "" : undefined}>
          {Math.min(Math.abs(one - near), Math.abs(one - page)) > 1
            ? null
            : itemsOf(items, one, size).map((item) => (
                <li key={item.slug}>
                  {children(item)}
                </li>
              ))}
        </ul>
      ))}
    </div>
  );
}
