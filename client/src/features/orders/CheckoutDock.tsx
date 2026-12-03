"use client";

import { type RefObject, useEffect, useState } from "react";
import { formatPrice } from "@/lib/format";
import { isTypingField, showCheckoutDock } from "./checkoutDockRules";

// La barre collée en bas, sur téléphone et tablette. Elle ne confirme rien : le seul bouton de confirmation reste après
// la case des conditions générales (loi 18-05). « Continuer » fait seulement défiler jusqu'à la validation.
export default function CheckoutDock({ total, target }: { total: number; target: RefObject<HTMLElement | null> }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let typing = false;
    let leaving: number | undefined;
    const update = () => {
      const element = target.current;
      if (!element) return;
      setVisible(showCheckoutDock({ validationTop: element.getBoundingClientRect().top, viewportHeight: window.innerHeight, typing }));
    };
    const onFocusIn = (event: FocusEvent) => {
      window.clearTimeout(leaving);
      typing = event.target instanceof HTMLElement && isTypingField(event.target as HTMLInputElement);
      update();
    };
    // La barre attend avant de revenir : réapparue entre l'appui et le clic, elle prendrait le toucher à sa place.
    const onFocusOut = () => {
      window.clearTimeout(leaving);
      leaving = window.setTimeout(() => {
        typing = false;
        update();
      }, 250);
    };
    update();
    // La hauteur de la page change sans défilement (livraison ou réservation, résumé déplié).
    const resized = new ResizeObserver(update);
    resized.observe(document.body);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      window.clearTimeout(leaving);
      resized.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, [target]);

  function goToValidation() {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
  }

  return (
    <div className={`checkout-dock lg:hidden ${visible ? "" : "is-hidden"}`} inert={!visible}>
      <div className="container-page flex items-center justify-between gap-4">
        <p className="leading-tight">
          <span className="block text-xs text-ink-muted">Total TTC</span>
          <span className="font-display text-xl font-bold whitespace-nowrap">{formatPrice(total)}</span>
        </p>
        <button type="button" className="btn btn-primary min-w-36" onClick={goToValidation}>
          Continuer
        </button>
      </div>
    </div>
  );
}
