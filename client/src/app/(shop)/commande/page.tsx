import ShopBackdrop from "@/features/shop/ShopBackdrop";
import type { Metadata } from "next";
import CheckoutForm from "@/features/orders/CheckoutForm";
import { CheckoutSteps } from "@/features/orders/CheckoutLayout";
import { getCurrentUser } from "@/lib/serverFetch";

export const metadata: Metadata = { title: "Commande" };

// Le compte est lu côté serveur : un client connecté retrouve son nom, son
// téléphone et son adresse, sans requête 401 inutile pour un invité.
export default async function CheckoutPage() {
  const user = await getCurrentUser();
  return (
    <ShopBackdrop top>
      <div className="container-page space-y-3 py-4">
        {/* Le titre et le fil sur une ligne (27/12) : le formulaire et le bouton tiennent à l'écran. */}
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <h1 className="checkout-title text-2xl lg:text-3xl">Commander</h1>
          <div className="w-full sm:w-96">
            <CheckoutSteps />
          </div>
        </div>
        <CheckoutForm user={user} />
      </div>
    </ShopBackdrop>
  );
}
