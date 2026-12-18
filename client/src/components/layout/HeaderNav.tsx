"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useBoutiqueHref } from "@/features/shop/useBoutiqueHref";
import { activeNavKey } from "./navigation";
import NavLinks from "./NavLinks";

// La navigation des grands écrans. Un seul trait bleu, qui glisse sous le lien de la page en cours et
// suit la souris quand on survole un autre lien (18/12). Il revient sous la page en cours quand la souris part.
// On le place à la main (style), sans état React : le déplacer ne redessine pas la barre à chaque mouvement.
export default function HeaderNav() {
  const active = activeNavKey(usePathname());
  const boutiqueHref = useBoutiqueHref();
  const box = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  // Le premier placement se fait sans glissement : sinon le trait partirait de la gauche de la barre.
  const placed = useRef(false);

  useEffect(() => {
    const container = box.current;
    const bar = line.current;
    if (!container || !bar) return;

    const currentLink = () => container.querySelector<HTMLElement>('a[aria-current="page"]');

    // Pose le trait sous un lien, aligné sur son texte (la largeur du lien moins son padding). Sans lien : il s'efface.
    function moveTo(link: HTMLElement | null, slide: boolean) {
      if (!bar || !container) return;
      if (!link) {
        bar.style.opacity = "0";
        return;
      }
      const linkBox = link.getBoundingClientRect();
      const containerBox = container.getBoundingClientRect();
      const style = getComputedStyle(link);
      const left = parseFloat(style.paddingLeft);
      const right = parseFloat(style.paddingRight);
      if (!slide) bar.style.transition = "none";
      bar.style.width = `${linkBox.width - left - right}px`;
      bar.style.transform = `translateX(${linkBox.left - containerBox.left + left}px)`;
      bar.style.opacity = "1";
      if (!slide) {
        // On force le navigateur à appliquer la position avant de remettre la transition.
        void bar.offsetWidth;
        bar.style.transition = "";
      }
    }

    moveTo(currentLink(), placed.current);
    placed.current = true;

    function onOver(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      const link = (event.target as Element).closest<HTMLElement>("a");
      if (link) moveTo(link, true);
    }
    const onLeave = () => moveTo(currentLink(), true);
    // La largeur d'un lien change quand la police se charge ou que la fenêtre se redimensionne.
    const resize = new ResizeObserver(() => moveTo(currentLink(), false));

    container.addEventListener("pointerover", onOver);
    container.addEventListener("pointerleave", onLeave);
    resize.observe(container);
    return () => {
      container.removeEventListener("pointerover", onOver);
      container.removeEventListener("pointerleave", onLeave);
      resize.disconnect();
    };
  }, [active, boutiqueHref]);

  return (
    <div ref={box} className="relative">
      <NavLinks active={active} boutiqueHref={boutiqueHref} />
      <span
        ref={line}
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[-2px] left-0 h-0.5 rounded-full bg-blue opacity-0 shadow-[0_0_8px_var(--blue)] transition-[transform,width,opacity] duration-300 ease-out motion-reduce:transition-none"
      />
    </div>
  );
}
