import type { Metadata } from "next";

export const metadata: Metadata = { title: "Hors ligne", robots: { index: false } };

// La page de secours du back-office (09/12) : le service worker (public/sw.js) l'affiche quand une page du back-office ne
// peut pas s'ouvrir faute de réseau et qu'aucune version n'en est gardée. Elle est gardée à l'installation du service worker.
export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl">Vous êtes hors ligne</h1>
      <p>Cette page a besoin du réseau. Les ventes, échanges, commandes par téléphone et réparations déjà ouverts continuent de marcher : elles sont gardées sur le téléphone et partent toutes seules dès que le réseau revient.</p>
      <p className="text-ink-muted">Pour vendre sans réseau, ouvrez l&apos;écran de vente avec l&apos;icône DropZone de votre téléphone.</p>
      {/* Un lien normal : sans réseau il revient ici, avec réseau il ouvre la vente. */}
      <a href="/admin/vente" className="btn btn-primary w-fit">
        Ouvrir la vente
      </a>
    </main>
  );
}
