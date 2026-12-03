"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import LoginForm from "./LoginForm";
import RegisterForm from "./RegisterForm";

type Side = "login" | "register";
const sideOf = (pathname: string): Side => (pathname === "/inscription" ? "register" : "login");

// La carte à deux faces : la connexion devant, l'inscription au dos (styles/auth.css). Les deux formulaires restent
// montés, ce qui est tapé n'est donc pas perdu en retournant la carte.
export default function AuthFlip() {
  const pathname = usePathname();
  const [shown, setShown] = useState({ pathname, side: sideOf(pathname) });
  // L'adresse a changé (lien, bouton retour) : la face suit. Ajuster l'état pendant le rendu évite un effet.
  if (shown.pathname !== pathname) setShown({ pathname, side: sideOf(pathname) });
  // Au clic sur le lien d'une face, la carte se retourne tout de suite, sans attendre la réponse du serveur.
  const turnTo = (side: Side) => () => setShown({ pathname, side });

  return (
    <div className="flip w-full max-w-md">
      <div className="flip__face flip__face--front" data-active={shown.side === "login"} inert={shown.side !== "login"}>
        <LoginForm onSwitch={turnTo("register")} />
      </div>
      <div className="flip__face flip__face--back" data-active={shown.side === "register"} inert={shown.side !== "register"}>
        <RegisterForm onSwitch={turnTo("login")} />
      </div>
    </div>
  );
}
