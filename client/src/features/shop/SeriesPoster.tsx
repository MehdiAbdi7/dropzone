import type { Palette } from "@/config/colors";
import type { SeriesPoster as Poster } from "@/types/api";
import { type Budget, priceOutOfBudget } from "./budget";
import PosterColumn from "./PosterColumn";
import PosterSlider from "./PosterSlider";
import { glowColor } from "./series";
import Logo from "@/components/ui/Logo";

// L'affiche d'une série : un bloc toujours sombre, comme une affiche de lancement, avec
// une colonne par modèle (à glisser sur téléphone, voir PosterSlider). La palette (teintes
// réglées dans Listes) donne les lueurs et les pastilles.
export default function SeriesPoster({
  poster,
  palette,
  budget = null,
}: {
  poster: Poster;
  palette: Palette;
  // Le budget du client : un modèle hors budget est grisé.
  budget?: Budget | null;
}) {
  const first = poster.models[0];
  const last = poster.models[poster.models.length - 1];
  const count = poster.models.length;

  return (
    <section aria-labelledby="poster-title" className="poster neon-deco">
      <div
        aria-hidden="true"
        className="poster-backdrop"
        style={{
          background: `radial-gradient(60% 80% at 0% 55%, ${glowColor(first.posterColor, palette)}, transparent 70%), radial-gradient(60% 80% at 100% 55%, ${glowColor(last.posterColor, palette)}, transparent 70%)`,
        }}
      />
      {/* Tout voir d'un coup (25/11) : les marges et le titre suivent la hauteur de l'écran (series-posters.css). */}
      <header className="poster-header relative px-4 text-center">
        {/* Sur téléphone, le logo de l'en-tête de la page est juste au-dessus : le répéter ici coûtait ~40 px (02/12). Caché
            aussi sur un écran d'ordinateur peu haut (`poster-logo`, 06/12). */}
        <div className="poster-logo hidden md:block">
          <Logo />
        </div>
        <h1 id="poster-title" className="poster-title poster-headline">
          {poster.name}
        </h1>
        <p className="text-xs tracking-[0.28em] text-ink-muted uppercase">
          La série · {count} modèle{count > 1 ? "s" : ""}
        </p>
      </header>
      <div className="poster-body relative">
        <PosterSlider
          names={poster.models.map((model) => model.name)}
          layout="slider"
        >
          {poster.models.map((model, index) => (
            // La clé : le nom du modèle (un modèle pas encore en vente n'a pas de slug produit).
            <PosterColumn
              key={model.name}
              model={model}
              palette={palette}
              outOfBudget={priceOutOfBudget(model.prices ?? [model.newFrom, model.dealFrom].filter((price) => price !== null), budget)}
              priority={index === 0}
            />
          ))}
        </PosterSlider>
      </div>
    </section>
  );
}
