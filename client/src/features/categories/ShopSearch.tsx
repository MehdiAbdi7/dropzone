import SeriesSearchBox from "@/features/shop/SeriesSearchBox";

// Le champ « Chercher un modèle… » des pages de la Boutique (01/12) : la même recherche de séries que la loupe de
// l'en-tête, une liste descend sous le champ et un clic mène à la page de la série. `category` limite la recherche aux séries
// de la catégorie de la page. `className` remplace la largeur par défaut : la capsule de filtres lui donne la place qui reste.
export default function ShopSearch({ category, className, placeholder }: { category?: string; className?: string; placeholder?: string }) {
  return <SeriesSearchBox category={category} className={className ?? "w-full sm:w-80"} placeholder={placeholder} />;
}
