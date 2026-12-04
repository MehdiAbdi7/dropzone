import type { Metadata } from "next";
import ConfirmationFromAddress from "./ConfirmationFromAddress";

export const metadata: Metadata = { title: "Commande confirmée" };

export default function ConfirmationPage() {
  return (
    <div className="container-page py-10">
      <ConfirmationFromAddress />
    </div>
  );
}
