"use client";

import { useState, type ComponentProps } from "react";
import { EyeIcon, EyeOffIcon } from "./icons";

// Un champ mot de passe avec son œil (02/12) : on vérifie ce qu'on a tapé au lieu de le retaper. Caché par défaut.
// Il accepte les mêmes réglages qu'un <input> (y compris `ref`, donc `register` de React Hook Form), sauf `type`.
export default function PasswordInput({
  className = "input",
  what = "le mot de passe",
  ...props
}: Omit<ComponentProps<"input">, "type"> & { what?: string }) {
  const [visible, setVisible] = useState(false);
  const label = `${visible ? "Masquer" : "Afficher"} ${what}`;

  return (
    <div className="relative">
      <input
        {...props}
        type={visible ? "text" : "password"}
        // Une fois visible, le champ est un texte : le téléphone ne doit ni mettre de majuscule ni corriger.
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className={`${className} pr-12`}
      />
      <button
        // `button` : sans cela, toucher l'œil enverrait le formulaire.
        type="button"
        aria-label={label}
        title={label}
        aria-controls={props.id}
        disabled={props.disabled}
        // Le champ garde le focus : sur téléphone, le clavier ne se referme pas.
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setVisible((shown) => !shown)}
        className="absolute inset-y-0 right-0 grid w-12 cursor-pointer place-items-center rounded-r-[var(--radius-field)] text-ink-muted hover:text-ink"
      >
        {visible ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
      </button>
    </div>
  );
}
