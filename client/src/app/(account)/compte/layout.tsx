import { redirect } from "next/navigation";
import ShopBackdrop from "@/features/shop/ShopBackdrop";
import { getCurrentUser } from "@/lib/serverFetch";

// Deuxième couche de protection : le cookie existe (vérifié par proxy.ts), mais
// est-il valable ? Le serveur de Next demande à l'API qui est connecté.
export default async function AccountAreaLayout({ children }: LayoutProps<"/compte">) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/connexion?suite=/compte");
  }
  // Le même fond que la boutique (03/12). Le contenu reste en haut : centré, il sauterait d'un onglet à l'autre.
  return (
    <ShopBackdrop contentMax={1200} top>
      <div className="container-page py-8 lg:py-10">{children}</div>
    </ShopBackdrop>
  );
}
