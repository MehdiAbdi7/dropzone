"use client";

import { useSyncExternalStore } from "react";
import { currentTheme, type Theme } from "@/lib/theme";
import { useChooseTheme } from "./useChooseTheme";

const CHOICES: { value: Theme; label: string }[] = [
  { value: "dark", label: "Sombre" },
  { value: "light", label: "Clair" },
];

// Le thème affiché change aussi par le bouton lune de l'en-tête : on suit l'attribut posé sur la page.
function watchTheme(listener: () => void) {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

// « Apparence » dans Mon profil (02/12) : le choix est gardé sur le compte et repris sur tous les appareils.
export default function AppearanceBlock({ panel }: { panel: string }) {
  const shown = useSyncExternalStore<Theme>(watchTheme, currentTheme, () => "dark");
  const [choose, { error }] = useChooseTheme();

  return (
    <fieldset className={`${panel} p-5 sm:p-6`}>
      <legend className="sr-only">Apparence</legend>
      <div className="mb-4 space-y-1">
        <h2 className="text-lg" aria-hidden="true">
          Apparence
        </h2>
        <p className="text-sm text-ink-muted">Votre choix vous suit : il revient à chaque connexion, sur tous vos appareils.</p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:max-w-xs">
        {CHOICES.map((choice) => (
          <button
            key={choice.value}
            type="button"
            aria-pressed={shown === choice.value}
            onClick={() => choose(choice.value)}
            className={`btn ${shown === choice.value ? "btn-primary" : "btn-secondary"}`}
          >
            {choice.label}
          </button>
        ))}
      </div>
      {error ? (
        <p role="alert" className="field-error">
          Le choix n&apos;a pas pu être enregistré sur votre compte.
        </p>
      ) : null}
    </fieldset>
  );
}
