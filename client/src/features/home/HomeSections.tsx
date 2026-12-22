import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRightIcon } from "@/components/ui/icons";
import Spinner from "@/components/ui/Spinner";
import { ARRIVAL_TYPES, arrivalsShown } from "./arrivalTypes";
import LatestTabs from "./LatestTabs";
import { publicFetch, publicFetchPage } from "@/lib/publicFetch";
import type { ProductCard, ProductDetail } from "@/types/api";
import DeviceStage from "./DeviceStage";
import { DEALS_STAGE, FAMILIES, HERO_STAGE } from "./homeContent";
import { getPalette } from "@/lib/palette";
import AffairCarousel, { type AffairSlideData } from "./AffairCarousel";
import { carouselSlides, slidePhoto } from "./showcase";
import { dealDevices, heroDevices, type StagePhotos } from "./stageLayout";
import RisingWords from "./RisingWords";
import RiseOnView from "./RiseOnView";
import RisingSubtitle from "./RisingSubtitle";
import RisingTitle from "./RisingTitle";

// Les parties de l'accueil qui lisent l'API.
// Chacune est un Server Component async : tant que son `await` attend l'API, React montre
// à sa place le `fallback` de son <Suspense> (voir app/(shop)/page.tsx). Le hero et le bandeau
// demandent tous deux /stage : dans un même rendu, Next ne fait qu'un appel par adresse
// (voir publicFetch.ts).

// La roue à la place d'une partie qui attend l'API. min-h : la place réservée limite le
// saut de la page quand le contenu arrive.
export function SectionLoading({ label }: { label: string }) {
  return (
    <div className="grid min-h-72 place-items-center text-ink-muted">
      <Spinner label={label} />
    </div>
  );
}

// Les photos des deux socles, choisies dans le back-office (06/11) ; null : les dessins.
export async function HeroStage() {
  const stage = await publicFetch<StagePhotos>("/stage");
  return (
    <DeviceStage
      id="hero"
      urgent
      devices={heroDevices(stage)}
      className={`${HERO_STAGE} stage-intro`}
    />
  );
}

export async function Deals() {
  const [deals, stage] = await Promise.all([
    publicFetchPage<ProductCard>("/products?condition=affaire&limit=1"),
    publicFetch<StagePhotos>("/stage"),
  ]);
  // Le bandeau des affaires n'apparaît que s'il y a vraiment des affaires en stock.
  if ((deals?.pagination.total ?? 0) === 0) {
    return null;
  }
  return (
    <DealsBanner
      stage={
        <DeviceStage
          id="deals"
          devices={dealDevices(stage)}
          className={DEALS_STAGE}
        />
      }
    />
  );
}

const DEALS_EYEBROW = "Les occasions du moment";
// Le rouge est la couleur de l'occasion (22/12) : « pièce par pièce » et le bouton du bandeau.
const DEALS_TITLE = "Testées et décrites";
const DEALS_ACCENT = "pièce par pièce";

// Le bandeau lui-même : le même pendant l'attente (avec la roue) et une fois prêt.
export function DealsBanner({ stage }: { stage: ReactNode }) {
  return (
    <section aria-labelledby="deals-title" className="scroll-mt-4 px-8 py-14">
      {/* La carte du site, comme la capsule des garanties sous le hero (22/12) : même fond, même bord, mêmes néons de coin. */}
      <div className="card neon-deco relative grid items-center gap-6 overflow-hidden rounded-[var(--radius-block)] px-6 py-8 sm:px-10 md:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] md:py-6">
        {/* Les textes arrivent comme ceux du hero (20/12) : mot par mot, puis le bouton. */}
        <RiseOnView className="relative z-10 space-y-4 text-center md:text-left">
          <p className="text-sm font-bold tracking-[0.14em] text-red uppercase">
            <span className="sr-only">{DEALS_EYEBROW}</span>
            <RisingWords text={DEALS_EYEBROW} />
          </p>
          <h2
            id="deals-title"
            aria-label={`${DEALS_TITLE} ${DEALS_ACCENT}`}
            className="text-3xl sm:text-4xl"
          >
            {/* `from` : les quatre mots du surtitre, puis les trois du titre, montent d'abord. */}
            <RisingWords text={DEALS_TITLE} from={4} /> <RisingWords text={DEALS_ACCENT} from={7} className="text-red" />
          </h2>
          <RisingSubtitle
            className="mx-auto max-w-md text-ink-muted [--rise-start:0.85s] md:mx-0"
            text={"Note, batterie, pièces d'origine ou compatibles, avec ou sans boîte\u00a0: chaque occasion a sa radiographie, et certaines ont des accessoires offerts."}
          />
          <div className="hero-reveal [--reveal-order:1]">
            <Link href="/boutique" className="btn btn-primary btn-deal">
              Voir les occasions
              <ArrowRightIcon size={18} />
            </Link>
          </div>
        </RiseOnView>
        {stage}
      </div>
    </section>
  );
}

// Les derniers arrivages de chaque type (12/11, par type le 22/12) : ce que chaque onglet demande est dans arrivalTypes.ts.
// Un type sans stock n'apparaît pas dans le sélecteur.
export async function LatestProducts() {
  // La palette : la pastille devant la couleur de chaque carte.
  const [lists, palette] = await Promise.all([
    Promise.all(ARRIVAL_TYPES.map(({ path }) => publicFetchPage<ProductCard>(path))),
    getPalette(),
  ]);
  if (lists.every((list) => !list)) {
    return (
      <p role="alert" className="card p-6">
        Le catalogue ne répond pas pour le moment. Rechargez la page dans
        quelques secondes.
      </p>
    );
  }
  const groups = ARRIVAL_TYPES.map((type, index) => ({ ...type, products: arrivalsShown(lists[index]?.data ?? [], type.bySubcategory) })).filter(
    ({ products }) => products.length > 0,
  );
  return groups.length > 0 ? <LatestTabs groups={groups} palette={palette} /> : null;
}

// Les DERNIÈRES occasions ajoutées au stock, une à la fois dans un carrousel (30/11, demande de Mehdi) : la photo de l'appareil et la même
// fiche que l'étape finale de la Boutique (prix, note, schéma, batterie, caractéristiques). On demande les arrivages en occasion (du plus
// récent au plus ancien, un exemplaire par ligne), puis la fiche de chaque produit pour retrouver l'exemplaire exact (carouselSlides).
// Une marge de 4 pour les occasions sautées (épuisées entre-temps, fiche indisponible).
const CAROUSEL_SLIDES = 6;

export async function AffairShowcase() {
  const [arrivals, palette] = await Promise.all([
    publicFetchPage<ProductCard>(
      `/products?sort=arrivages&condition=affaire&appareils=1&enstock=1&limit=${CAROUSEL_SLIDES + 4}`,
    ),
    getPalette(),
  ]);
  const cards = arrivals?.data ?? [];
  // Une fiche par produit, même si plusieurs de ses occasions sont dans la liste (Next ne refait pas le même appel dans un rendu).
  const slugs = [...new Set(cards.map((card) => card.slug))];
  const fetched = await Promise.all(
    slugs.map((slug) => publicFetch<ProductDetail>(`/products/${slug}`)),
  );
  const details = Object.fromEntries(
    slugs.map((slug, index) => [slug, fetched[index]]),
  );
  const slides = carouselSlides(cards, details, CAROUSEL_SLIDES);
  if (slides.length === 0) {
    return <AffairSheet example={null} />;
  }
  const data: AffairSlideData[] = slides.map(({ product, unit }) => ({
    key: `${product.slug}-${unit.reference}`,
    name: product.name,
    slug: product.slug,
    kind: product.category.kind,
    photo: slidePhoto(product, unit),
    unit,
    count: product.variants
      .filter(
        (variant) => variant.condition === "refurbished" && variant.stock > 0,
      )
      .reduce((sum, variant) => sum + variant.stock, 0),
  }));
  return (
    <AffairSheet example={<AffairCarousel slides={data} palette={palette} />} />
  );
}

// Les trois familles de la fiche en rangée, et dessous l'exemple : le carrousel d'occasions (ou la roue pendant l'attente).
// Sans exemple, seules les trois familles restent.
export function AffairSheet({ example }: { example: ReactNode | null }) {
  return (
    <section aria-labelledby="families-title" className="container-page pb-14">
      <div className="mb-8 text-center">
        <div className="flex items-center justify-center gap-3">
          <span className="rule-gradient w-6 sm:w-16" aria-hidden="true" />
          <RisingTitle id="families-title" className="text-2xl sm:text-3xl" title="Ce que dit la fiche d'une occasion" />
          <span
            className="rule-gradient w-6 -scale-x-100 sm:w-16"
            aria-hidden="true"
          />
        </div>
        <RisingSubtitle
          onView
          className="mx-auto mt-2 max-w-xl text-ink-muted"
          text="Avant de commander, vous voyez la note, la batterie et tout ce qui a été changé. Trois familles, toujours dans le même ordre."
        />
      </div>
      <div className="grid gap-8">
        {/* Téléphone : trois petites tuiles côte à côte (icône et titre), le texte vient dès 640 px (30/11, « ça fait trop » sur téléphone). */}
        <ul className="grid grid-cols-3 gap-2 sm:gap-3 md:grid-cols-3">
          {FAMILIES.map((family) => (
            <li
              key={family.title}
              className="card neon-deco flex flex-col items-center gap-2 p-3 text-center sm:flex-row sm:items-start sm:gap-4 sm:p-4 sm:text-left"
            >
              <span
                className={`grid size-11 shrink-0 place-items-center rounded-full ${family.tone}`}
              >
                {family.icon}
              </span>
              <div>
                <h3 className="text-base">{family.title}</h3>
                <p className="mt-1 text-sm text-ink-muted max-sm:hidden">
                  {family.text}
                </p>
              </div>
            </li>
          ))}
        </ul>
        {example}
      </div>
    </section>
  );
}
