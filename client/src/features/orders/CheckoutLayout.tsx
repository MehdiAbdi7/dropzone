import Link from "next/link";
import type { ReactNode } from "react";
import { CheckIcon } from "@/components/ui/icons";

// L'habillage de la page Commander (03/12) : le fil des étapes, les parties du formulaire et les tuiles de choix.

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

// Une partie du formulaire : un titre, ses champs. Les parties partagent un seul bloc (27/12) pour tenir à l'écran.
export function CheckoutPart({ title, id, icon, children }: { title: string; id: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-2.5 py-3 first:pt-0 last:pb-0">
      <h2 id={id} className="flex items-center gap-2 text-base">
        <span aria-hidden="true" className="grid size-7 place-items-center rounded-full bg-blue text-on-brand">
          {icon}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

// Une icône dans le champ, à gauche (27/12, demande de Mehdi).
export function WithIcon({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="with-icon">
      <span aria-hidden="true">{icon}</span>
      {children}
    </span>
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
      <span className="min-w-0">
        <span className="checkout-tile__title block leading-snug font-semibold">{title}</span>
        <span className="block text-xs text-ink-muted">{text}</span>
      </span>
    </label>
  );
}
