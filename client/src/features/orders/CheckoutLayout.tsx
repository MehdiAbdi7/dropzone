import Link from "next/link";
import type { ReactNode, Ref } from "react";
import { CheckIcon } from "@/components/ui/icons";

// L'habillage de la page Commander (03/12) : le fil des étapes, les blocs numérotés et les tuiles de choix.

export function CheckoutSteps() {
  return (
    <nav aria-label="Étapes de la commande">
      <ol className="checkout-steps">
        <li className="is-done">
          <Link href="/panier">
            <span className="checkout-steps__dot">
              <CheckIcon size={14} />
            </span>
            Panier
          </Link>
        </li>
        <li className="is-current" aria-current="step">
          <span className="checkout-steps__dot">2</span>
          Commander
        </li>
        <li>
          <span className="checkout-steps__dot">3</span>
          Confirmation
        </li>
      </ol>
    </nav>
  );
}

export function CheckoutBlock({
  number,
  title,
  id,
  ref,
  children,
}: {
  number: number;
  title: string;
  id: string;
  ref?: Ref<HTMLElement>;
  children: ReactNode;
}) {
  return (
    <section ref={ref} aria-labelledby={id} className="glass-panel neon-deco scroll-mt-20 space-y-4 p-4 sm:p-6">
      <h2 id={id} className="flex items-center gap-3 text-xl">
        <span className="checkout-number" aria-hidden="true">
          {number}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

// Une tuile de choix : le bouton radio reste dans la page (clavier, lecteur d'écran), la tuile est son habillage.
export function ChoiceTile({
  checked,
  title,
  text,
  icon,
  children,
}: {
  checked: boolean;
  title: string;
  text: string;
  icon?: ReactNode;
  // Le <input type="radio"> relié au formulaire.
  children: ReactNode;
}) {
  return (
    <label className={`checkout-tile ${checked ? "is-checked" : ""}`}>
      {children}
      <span className="checkout-tile__check" aria-hidden="true">
        <CheckIcon size={12} />
      </span>
      {icon ? (
        <span className="checkout-tile__icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span className="block leading-snug font-semibold">{title}</span>
      <span className="block text-sm text-ink-muted">{text}</span>
    </label>
  );
}
