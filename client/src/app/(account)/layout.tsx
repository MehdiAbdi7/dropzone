import BottomNav from "@/components/layout/BottomNav";
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import PageRestart from "@/components/layout/PageRestart";
import ClickWave from "@/components/ui/ClickWave";

// Les pages de compte gardent l'en-tête de la boutique, et sur téléphone sa barre du bas.
export default function AccountLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Header />
      <main id="contenu" className="neon-plain flex-1">
        <PageRestart>{children}</PageRestart>
      </main>
      <Footer />
      <BottomNav />
      <ClickWave />
    </>
  );
}
