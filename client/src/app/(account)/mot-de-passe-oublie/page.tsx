import type { Metadata } from "next";
import ForgotPasswordFlow from "@/features/auth/ForgotPasswordFlow";
import NeonStage from "@/features/home/NeonStage";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default function ForgotPasswordPage() {
  return (
    <NeonStage title="Mot de passe oublié" intro="Un code envoyé par email vous permet d'en choisir un nouveau.">
      <ForgotPasswordFlow />
    </NeonStage>
  );
}
