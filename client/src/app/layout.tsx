import type { Metadata, Viewport } from "next";
import { Manrope, Montserrat } from "next/font/google";
import StoreProvider from "./StoreProvider";
import DialogDismiss from "@/components/ui/DialogDismiss";
import InstallEventScript from "@/components/ui/InstallEventScript";
import InAppReturn from "@/components/layout/InAppReturn";
import NeonSync from "@/components/ui/NeonSync";
import OldDeviceScript from "@/components/ui/OldDeviceScript";
import ScreenFitScript from "@/components/ui/ScreenFitScript";
import Splash from "@/components/ui/Splash";
import SplashScript from "@/components/ui/SplashScript";
import ThemeScript from "@/components/ui/ThemeScript";
import PageLoader from "@/features/shop/PageLoader";
import { SITE_INDEXABLE, SITE_URL } from "@/config/site";
import { STORE_INFO } from "@/config/storeInfo";
import "./globals.css";

// Manrope pour le texte, Montserrat pour les titres.
const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"] });
const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const DESCRIPTION = "Démo non officielle d'une boutique en ligne pour DropZone.";

// metadataBase : les images et adresses relatives (Open Graph, canonical) deviennent absolues.
// L'aperçu d'un lien partagé (WhatsApp, Instagram, Facebook) vient d'openGraph, l'image
// d'app/opengraph-image.jpg ; une fiche produit la remplace par sa propre photo.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "DropZone (démo)", template: "%s · DropZone (démo)" },
  description: DESCRIPTION,
  robots: SITE_INDEXABLE ? { index: true, follow: true } : { index: false, follow: false },
  openGraph: {
    type: "website",
    locale: "fr_DZ",
    siteName: "DropZone (démo)",
    title: "DropZone (démo)",
    description: `${STORE_INFO.tagline}. ${DESCRIPTION}`,
  },
  twitter: { card: "summary_large_image" },
};

// L'en-tête est noir dans les deux thèmes : la barre du navigateur mobile aussi.
// Zoom bloqué sur téléphone (25/11, demande de Mehdi) : `maximumScale` et `userScalable` pour Chrome et Android,
// `touch-action` (globals.css) pour Safari iOS, qui ignore ces deux réglages.
export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      data-theme="dark"
      // ThemeScript peut changer data-theme avant React : on prévient React que
      // cet attribut peut différer du HTML du serveur.
      suppressHydrationWarning
      // scroll-pt-20 : un lien vers une section (#categories) s'arrête sous l'en-tête collant.
      className={`${manrope.variable} ${montserrat.variable} h-full scroll-pt-20`}
    >
      <head>
        <OldDeviceScript />
        <ThemeScript />
        <SplashScript />
        <ScreenFitScript />
        <InstallEventScript />
      </head>
      {/* Le bandeau « Démo non officielle » est retiré le 23/11 (demande de Mehdi) : le site reste hors des moteurs de
          recherche tant que SITE_INDEXABLE n'est pas à true (noindex et robots.txt, config/site.ts). */}
      <body className="flex min-h-full flex-col">
        <Splash />
        <NeonSync />
        <InAppReturn />
        <DialogDismiss />
        <StoreProvider>
          <PageLoader>{children}</PageLoader>
        </StoreProvider>
      </body>
    </html>
  );
}
