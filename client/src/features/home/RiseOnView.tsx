"use client";

import { type ReactNode, useLayoutEffect, useRef } from "react";

// L'ouverture du hero (les mots du titre montent, puis le texte et le bouton) pour un bloc plus bas dans la page (20/12) :
// elle attend qu'on arrive dessus, sinon elle se jouerait hors de l'écran. Les mots sont des <RisingWords>, les blocs
// qui montent ont la classe hero-reveal (hero-intro.css). Comme Reveal, l'attente est posée au montage : sans JavaScript,
// le texte reste visible.
export default function RiseOnView({
  as: Tag = "div",
  id,
  label,
  className,
  children,
}: {
  // Un titre peut porter l'attente lui-même (RisingTitle), sans <div> en plus autour de lui.
  as?: "div" | "h2" | "p" | "span";
  id?: string;
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement & HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    element.dataset.rise = "wait";
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          element.dataset.rise = "shown";
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag ref={ref} id={id} aria-label={label} className={className}>
      {children}
    </Tag>
  );
}
