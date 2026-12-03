import type { ReactNode } from "react";
import AuthFlip from "@/features/auth/AuthFlip";
import NeonStage from "@/features/home/NeonStage";

// Connexion et inscription partagent cette mise en page (03/12). Next la garde en place quand on passe de l'une à
// l'autre : la carte reste à l'écran et peut se retourner, tout en gardant deux adresses.
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <NeonStage>
      <AuthFlip />
      {children}
    </NeonStage>
  );
}
