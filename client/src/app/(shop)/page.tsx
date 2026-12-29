import Link from "next/link";
import { Fragment, Suspense, type CSSProperties } from "react";
import { ArrowRightIcon } from "@/components/ui/icons";
import ScrollToHash from "@/components/ui/ScrollToHash";
import HomeCategories from "@/features/categories/HomeCategories";
import HeroFit from "@/features/home/HeroFit";
import { NeonSides, fadeToward } from "@/features/home/NeonLines";
import Faq from "@/features/home/Faq";
import { StageLoading } from "@/features/home/DeviceStage";
import GoogleReviews from "@/features/home/GoogleReviews";
import Guarantees from "@/features/home/Guarantees";
import Reveal from "@/features/home/Reveal";
import RisingWords from "@/features/home/RisingWords";
import {
  AffairSheet,
  AffairShowcase,
  Deals,
  DealsBanner,
  HeroStage,
  LatestProducts,
  SectionLoading,
} from "@/features/home/HomeSections";
import {
  BOTTOM_GUARANTEES,
  DEALS_STAGE,
  HERO_STAGE,
  TOP_GUARANTEES,
} from "@/features/home/homeContent";
import { STORE_INFO } from "@/config/storeInfo";
import RisingSubtitle from "@/features/home/RisingSubtitle";
import RisingTitle from "@/features/home/RisingTitle";

// Les traits de néon ne vivent que dans la marge, à l'extérieur du carrousel (25/11, remarque de
// Mehdi : ils passaient sous les cartes, et le fondu des bords du carrousel les laissait voir à
// travers). Le carrousel déborde du conteneur de 1200 px (flèches et débord de `xl`) : mesuré à
// 1350 px, il occupe 1248 px. `100vw` compte la barre de défilement (environ 15 px) que la page
// n'a pas, d'où 1260 px : la marge libre de chaque côté est (100vw - 1260px) / 2, et 0 en
// dessous (pas de décor sur un écran plus étroit, plutôt qu'un décor sur les cartes).
const LATEST_SIDE_DECORATION_WIDTH = "max(0px, calc((100vw - 1260px) / 2))";

// L'accueil s'affiche tout de suite (06/11). Avant, la page attendait toutes les réponses de
// l'API pour s'afficher d'un bloc : quand Render réveille le serveur endormi (jusqu'à une
// minute), on ne voyait que les cartes grises de loading.tsx. Maintenant, seules les parties
// qui lisent l'API attendent, chacune dans son <Suspense> avec une roue de chargement : le
// serveur de Next envoie d'abord le reste de la page, puis chaque partie dès qu'elle est
// prête (le « streaming »). La page elle-même n'attend rien, donc loading.tsx ne s'affiche
// plus ici. Les parties qui lisent l'API sont dans features/home/HomeSections.tsx, les
// textes dans features/home/homeContent.tsx.
const TITLE = "Le bon appareil.";
// Le titre du hero, sur deux lignes. La seconde est un seul dégradé du bleu (« Neuf ») au rouge (« d'occasion. »), découpé mot par mot :
// chaque mot commence à la couleur où le précédent s'arrête, donc la suite reste juste quand la ligne se coupe sur téléphone (29/12,
// demande de Mehdi : le dégradé porté par le seul « ou » passait par quatre couleurs sur deux lettres). Le découpage doit être sur le mot
// qui bouge (RisingWords), pas autour de la ligne.
const EYEBROW = "Sélectionnés d'Europe";
const EYEBROW_PLACE = `· ${STORE_INFO.town}, ${STORE_INFO.city}`;
const TITLE_GRADIENT = [
  { word: "Neuf", colors: "text-blue" },
  { word: "scellé", colors: "bg-[linear-gradient(90deg,var(--blue)_35%,var(--brand-violet))] bg-clip-text text-transparent" },
  { word: "ou", colors: "bg-[linear-gradient(90deg,var(--brand-violet),var(--brand-pink))] bg-clip-text text-transparent" },
  { word: "d'occasion.", colors: "bg-[linear-gradient(90deg,var(--brand-pink),var(--red)_45%)] bg-clip-text text-transparent" },
];
const TITLE_ACCENT = TITLE_GRADIENT.map(({ word }) => word).join(" ");

export default function HomePage() {
  return (
    <>
      {/* 1. Le hero : il suit le thème (noir en sombre, gris clair en clair), avec le même décor. */}
      <section
        data-home=""
        aria-labelledby="hero-title"
        // Le fond du hero passe DERRIÈRE l'en-tête (-mt puis pt de sa hauteur) : la capsule flotte dessus, sans bande unie.
        // Sur ordinateur (02/12, revu le 03/12), le hero remplit exactement la fenêtre, en-tête compris, et
        // contient la capsule des garanties : tout se voit sans défiler. Le conteneur prend la place que la capsule
        // ne prend pas (`flex-1`) : le navigateur répartit. `--hero-h` n'est qu'une estimation de la hauteur de ce
        // conteneur (fenêtre - 14 rem pour l'en-tête et la capsule), bornée à 28 rem (petite fenêtre : on laisse
        // défiler) et 70 rem ; elle sert à dimensionner le socle (`.hero-stage` et `.hero-container`,
        // utilities.css). Le texte et le socle sont centrés entre l'en-tête et la capsule.
        // `svh` est sûr ici : sur ordinateur la barre d'adresse ne se replie pas. Sur téléphone, aucune unité
        // de hauteur d'écran (elles faisaient grandir les affiches au défilement).
        className="relative isolate -mt-header overflow-hidden pt-header lg:flex lg:min-h-svh lg:flex-col lg:[--hero-h:clamp(28rem,calc(100svh_-_14rem),70rem)]"
      >
        {/* Sur mobile (11/11), le hero est resserré pour que « Voir la boutique » reste visible
            sans défiler, même sur un petit écran : espacements, titre et texte plus courts.
            Il est centré, comme l'image du dessous, avec une seule barre de recherche (la loupe
            dedans). Les écarts suivent les groupes : serrés dans un groupe (surtitre et titre,
            bouton et recherche), larges entre deux. À partir de sm, la mise en page d'origine. */}
        <HeroFit />
        <div className="container-page hero-container grid items-center gap-9 pt-4 pb-10 sm:gap-8 sm:pt-10 lg:w-full lg:flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-10 lg:pt-6 lg:pb-5">
          <div className="hero-text space-y-8 text-center sm:space-y-6 sm:text-left">
            {/* Où est le magasin, dès la première ligne. Sur téléphone, un peu plus petit ; si la ligne ne tient pas,
                elle se coupe entre les deux morceaux, jamais au milieu. */}
            <p className="text-sm font-bold tracking-[0.14em] text-red-ink uppercase max-sm:mb-4 max-sm:text-xs max-sm:tracking-[0.1em]">
              <span className="sr-only">{`${EYEBROW} ${EYEBROW_PLACE}`}</span>
              <span className="whitespace-nowrap">
                <RisingWords text={EYEBROW} />
              </span>{" "}
              <span className="whitespace-nowrap">
                <RisingWords text={EYEBROW_PLACE} from={2} />
              </span>
            </p>
            <h1
              id="hero-title"
              aria-label={`${TITLE} ${TITLE_ACCENT}`}
              // Sur mobile, la taille suit la largeur de l'écran : 34 px sur un petit téléphone, 46 px sur un
              // grand (hero-intro.css, qui s'en sert aussi pour calculer la place du socle).
              className="hero-title leading-[1.1] text-balance font-extrabold sm:text-wrap tracking-tight max-sm:mb-5"
            >
              <RisingWords text={TITLE} />
              <span className="mx-auto block w-fit pb-1 sm:mx-0">
                {TITLE_GRADIENT.map(({ word, colors }, index) => (
                  <Fragment key={word}>
                    {index > 0 ? " " : null}
                    <RisingWords text={word} from={3 + index} className={colors} />
                  </Fragment>
                ))}
              </span>
            </h1>
            {/* Sur mobile, une phrase : le détail de la fiche est expliqué plus bas dans la page. */}
            <RisingSubtitle
              className="mx-auto max-w-[19rem] text-base text-balance text-ink-muted [--rise-start:0.7s] max-sm:mb-5 sm:hidden"
              text="Chaque occasion est testée et décrite pièce par pièce."
            />
            <RisingSubtitle
              className="hidden max-w-lg text-lg text-ink-muted [--rise-start:0.7s] sm:block"
              text={"Smartphones, PC portables et tablettes importés d'Europe. Chaque occasion est testée et décrite pièce par pièce\u00a0: note, batterie, pièces changées et boîte."}
            />
            <div className="hero-reveal [--reveal-order:1] flex flex-wrap justify-center gap-3 sm:justify-start">
              <Link
                href="/boutique"
                className="btn btn-primary max-sm:min-h-12 max-sm:px-8"
              >
                Voir la boutique
                <ArrowRightIcon size={18} />
              </Link>
            </div>
          </div>
          <Suspense
            fallback={<StageLoading id="hero" className={HERO_STAGE} />}
          >
            <HeroStage />
          </Suspense>
        </div>

        {/* 2. Les garanties, en capsule au bas du hero (03/12), avec le cadre et le décor néon des cartes du site
            (bleu en haut à gauche, rouge en bas à droite). Pas de Reveal : elle est dans le premier écran. */}
        <div role="group" aria-label="Nos garanties" className="container-page relative pb-4">
          <div className="card neon-deco px-3 py-4 sm:px-6">
            <Guarantees items={TOP_GUARANTEES} compact />
          </div>
        </div>
      </section>

      {/* 3. Les catégories. La section prend toute la largeur pour que les traits de néon
          (bleus à gauche, rouges à droite, comme derrière le socle) touchent les bords de
          l'écran ; le contenu reste centré au-dessus, dans container-page. */}
      <Reveal>
        <section
          id="categories"
          aria-labelledby="categories-title"
          className="relative scroll-mt-4 overflow-hidden"
        >
          <NeonSides id="categories" mobileTop />
          <div className="container-page relative z-10 pt-14 pb-6 sm:py-14">
            <ScrollToHash id="categories" />
            <div className="mb-8 text-center">
              <div className="flex items-center justify-center gap-3 sm:gap-4">
                {/* Sur mobile, le titre tient sur une seule ligne (sa taille suit la largeur de l'écran) et les traits sont courts :
                    sur deux lignes, la boîte du titre reste aussi large que la place libre et les traits partaient loin du texte (18/12). */}
                <span
                  className="rule-gradient w-4 sm:w-16"
                  aria-hidden="true"
                />
                <RisingTitle id="categories-title" className="text-[clamp(1.125rem,5.6vw,1.5rem)] whitespace-nowrap sm:text-3xl" title="Acheter par catégorie" />
                <span
                  className="rule-gradient w-4 sm:w-16"
                  aria-hidden="true"
                />
              </div>
              <RisingSubtitle onView className="mt-2 text-ink-muted" text="Trouvez l'appareil qu'il vous faut." />
            </div>
            {/* Lues dans l'API : la roue pendant l'attente, comme les autres parties de l'accueil. */}
            <Suspense
              fallback={<SectionLoading label="Chargement des catégories…" />}
            >
              <HomeCategories />
            </Suspense>
          </div>
        </section>
      </Reveal>

      {/* 4. Les derniers arrivages, avec les nouvelles cartes produit. */}
      <Reveal>
        <section
          aria-labelledby="latest-title"
          className="relative pt-6 pb-4 sm:pt-14"
          style={
            {
              "--latest-side-decoration-width": LATEST_SIDE_DECORATION_WIDTH,
            } as CSSProperties
          }
        >
          <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden sm:hidden">
            <NeonSides id="latest-mobile" mobileTop />
          </div>
          <div className="pointer-events-none absolute inset-0 z-0 hidden overflow-hidden sm:block">
            <div
              className="absolute inset-y-0 left-0 overflow-hidden"
              style={{
                width: LATEST_SIDE_DECORATION_WIDTH,
                ...fadeToward("right"),
              }}
            >
              <NeonSides id="latest-left" side="left" />
            </div>
            <div
              className="absolute inset-y-0 right-0 overflow-hidden"
              style={{
                width: LATEST_SIDE_DECORATION_WIDTH,
                ...fadeToward("left"),
              }}
            >
              <NeonSides id="latest-right" side="right" />
            </div>
          </div>
          <div className="container-page relative z-10 space-y-6">
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="w-full">
                <div className="flex items-center justify-center gap-3">
                  <span className="rule-gradient w-6 sm:w-10" aria-hidden="true" />
                  <RisingTitle id="latest-title" className="text-[clamp(1.125rem,5.6vw,1.5rem)] whitespace-nowrap sm:text-3xl" title="Nos derniers arrivages" />
                  <span className="rule-gradient w-6 sm:w-10" aria-hidden="true" />
                </div>
                <RisingSubtitle onView className="mt-1 text-ink-muted" text="Neufs scellés et occasions." />
              </div>
            </div>
            <Suspense
              fallback={<SectionLoading label="Chargement de la sélection…" />}
            >
              <LatestProducts />
            </Suspense>
          </div>
        </section>
      </Reveal>

      {/* 5. Le bandeau des affaires : affiché avec sa roue pendant l'attente, retiré s'il n'y
          a finalement aucune occasion en stock. */}
      <Reveal>
        <Suspense
          fallback={
            <DealsBanner
              stage={<StageLoading id="deals" className={DEALS_STAGE} />}
            />
          }
        >
          <Deals />
        </Suspense>
      </Reveal>

      {/* 6. Ce qui distingue DropZone : la fiche d'une affaire, avec un vrai exemple. */}
      <Reveal>
        <Suspense
          fallback={
            <AffairSheet
              example={<SectionLoading label="Chargement d'un exemple…" />}
            />
          }
        >
          <AffairShowcase />
        </Suspense>
      </Reveal>

      {/* 7. Les avis Google des clients. */}
      <Reveal>
        <GoogleReviews />
      </Reveal>

      <Reveal>
        <Faq />
      </Reveal>

      {/* 8. Les garanties du bas. */}
      <Reveal>
        <section aria-label="DropZone en bref" className="container-page">
          {/* Le même cadre et la même disposition que la capsule sous le hero (18/12, remarque de Mehdi) : la carte du site, l'icône
              bleue au-dessus du texte, tout centré. Avant, un cadre à part et des icônes dans une pastille à gauche du texte. */}
          <div className="card neon-deco px-3 py-4 sm:px-6">
            <Guarantees items={BOTTOM_GUARANTEES} compact />
          </div>
        </section>
      </Reveal>
    </>
  );
}
