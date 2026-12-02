// La silhouette de la page, affichée dès le clic pendant que le serveur la prépare (02/12). Avant, à l'intérieur de la
// boutique, rien ne bougeait après le clic : l'ancienne page restait figée jusqu'à la réponse. Next montre ces blocs
// grâce aux fichiers `loading.tsx` : chacun entoure sa page d'un <Suspense> dont ils sont le contenu d'attente.
//  - `grid` : un titre et des cartes (accueil, Boutique, catégorie, suivi…).
//  - `stage` : un grand bloc, comme l'affiche d'une série ou la page d'un produit.
export default function PageSkeleton({ variant = "grid" }: { variant?: "grid" | "stage" }) {
  return (
    <div className="page-skeleton container-page space-y-6 py-8" role="status">
      <span className="sr-only">Chargement de la page…</span>
      <div aria-hidden="true" className="space-y-3">
        <div className="skeleton-block h-8 w-48" />
        <div className="skeleton-block h-4 w-72 max-w-full" />
      </div>
      {variant === "grid" ? (
        <div aria-hidden="true" className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="skeleton-block h-44 sm:h-64" />
          ))}
        </div>
      ) : (
        <div aria-hidden="true" className="space-y-4">
          <div className="skeleton-block h-96" />
          <div className="skeleton-block mx-auto h-11 w-64 max-w-full" />
        </div>
      )}
    </div>
  );
}
