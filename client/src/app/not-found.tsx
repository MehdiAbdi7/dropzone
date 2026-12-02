import Link from "next/link";
import BottomNav from "@/components/layout/BottomNav";
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";

// La page introuvable, avec la navigation de la boutique (02/12) : on peut repartir d'où l'on veut. Le texte vaut pour
// une adresse mal tapée comme pour un produit vendu.
export default function NotFound() {
  return (
    <>
      <Header />
      {/* La lueur sur toute la largeur : posée sur le conteneur, elle s'arrêtait en rectangle. */}
      <main id="contenu" className="hero-glow flex flex-1 flex-col">
        <div className="container-page flex flex-1 flex-col items-center justify-center gap-5 py-20 text-center">
          <h1 className="text-4xl">Cette page n&apos;existe pas.</h1>
          <p className="max-w-md text-ink-muted">
            L&apos;adresse est peut-être erronée, ou le produit a été vendu ou retiré. Cherchez le modèle dans la boutique.
          </p>
          <Link href="/boutique" className="btn btn-primary">
            Aller à la Boutique
          </Link>
        </div>
      </main>
      <Footer />
      <BottomNav />
    </>
  );
}
