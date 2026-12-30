import ShopBackdrop from "@/features/shop/ShopBackdrop";
import type { Metadata } from "next";
import ConfirmationFromAddress from "./ConfirmationFromAddress";

export const metadata: Metadata = { title: "Commande confirmée" };

export default function ConfirmationPage() {
  return (
    <ShopBackdrop top>
      <div className="container-page py-4">
        <ConfirmationFromAddress />
      </div>
    </ShopBackdrop>
  );
}
