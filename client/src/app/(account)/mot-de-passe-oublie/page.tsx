import type { Metadata } from "next";
import ForgotPasswordFlow from "@/features/auth/ForgotPasswordFlow";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default function ForgotPasswordPage() {
  return (
    <div className="container-page space-y-6 py-10">
      <h1 className="text-3xl">Mot de passe oublié</h1>
      <p className="max-w-md text-ink-muted">Un code envoyé par email vous permet d&apos;en choisir un nouveau.</p>
      <ForgotPasswordFlow />
    </div>
  );
}
