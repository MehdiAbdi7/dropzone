"use client";

import { type ReactNode, useLayoutEffect, useRef } from "react";

// L'ouverture du hero (le titre s'écrit, puis le texte et le bouton montent) pour un bloc plus bas dans la page (20/12) :
// elle attend qu'on arrive dessus, sinon elle se jouerait hors de l'écran. Les lettres sont des <TypedText>, les blocs
// qui montent ont la classe hero-reveal (hero-intro.css). Comme Reveal, l'attente est posée au montage : sans JavaScript,
// le texte reste visible.
export default function TypeOnView({
  as: Tag = "div",
  id,
  label,
  className,
  children,
}: {
  // Un titre peut porter l'attente lui-même (TypedTitle), sans <div> en plus autour de lui.
  as?: "div" | "h2" | "span";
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
    element.dataset.typing = "wait";
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          element.dataset.typing = "shown";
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
