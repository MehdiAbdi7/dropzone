import Link from "next/link";
import { groupByOrigin } from "@/features/shop/originChoice";
import type { ReactNode } from "react";
import { ArrowRightIcon } from "@/components/ui/icons";
import Spinner from "@/components/ui/Spinner";
import { ARRIVAL_TYPES, ARRIVALS_ASKED, arrivalsShown } from "./arrivalTypes";
import LatestTabs from "./LatestTabs";
import { DEALS_HOME } from "@/features/shop/links";
import { publicFetch, publicFetchPage } from "@/lib/publicFetch";
import type { ProductCard, ProductDetail } from "@/types/api";
import DeviceStage from "./DeviceStage";
import { DEALS_STAGE, FAMILIES, HERO_STAGE } from "./homeContent";
import { getPalette } from "@/lib/palette";
import AffairCarousel, { type AffairSlideData } from "./AffairCarousel";
import { carouselSlides, slidePhoto } from "./showcase";
import { dealDevices, heroDevices, type StagePhotos } from "./stageLayout";
import StageBanner from "./StageBanner";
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

// Le bandeau lui-même : le même pendant l'attente (avec la roue) et une fois prêt. Le rouge est la couleur de l'occasion (22/12).
export function DealsBanner({ stage }: { stage: ReactNode }) {
  return (
    <section aria-labelledby="deals-title" className="scroll-mt-4 px-8 py-14">
      <StageBanner
        titleId="deals-title"
        eyebrow="Les occasions du moment"
        title="Testées et décrites"
        accent="pièce par pièce"
        text={"Note, batterie, pièces d'origine ou compatibles, avec ou sans boîte\u00a0: chaque occasion a sa radiographie, et certaines ont des accessoires offerts."}
        action={
          <Link href={DEALS_HOME} className="btn btn-primary btn-deal">
            Voir les occasions
            <ArrowRightIcon size={18} />
          </Link>
        }
        stage={stage}
      />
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
// récent au plus ancien, un exemplaire par ligne, dont on garde un par modèle), puis la fiche de chaque produit pour retrouver l'exemplaire exact (carouselSlides).
// Une marge de 4 pour les occasions sautées (épuisées entre-temps, fiche indisponible).
const CAROUSEL_SLIDES = 6;

export async function AffairShowcase() {
  const [arrivals, palette] = await Promise.all([
    publicFetchPage<ProductCard>(
      `/products?sort=arrivages&condition=affaire&appareils=1&enstock=1&limit=${ARRIVALS_ASKED}`,
    ),
    getPalette(),
  ]);
  const cards = arrivals?.data ?? [];
  // Une fiche par modèle, même si plusieurs de ses occasions sont dans la liste.
  const slugs = [...new Set(cards.map((card) => card.slug))].slice(0, CAROUSEL_SLIDES + 4);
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
    brand: product.deviceModel?.brand ?? product.maker?.name ?? null,
    slug: product.slug,
    category: product.category.slug,
    kind: product.category.kind,
    photo: slidePhoto(product, unit),
    unit,
    // Comme la fiche (28/12, demande de Mehdi) : les variantes, pas les quantités ; le même appareil venu de deux pays
    // n'en fait qu'une.
    count: groupByOrigin(
      product.variants.filter(
        (variant) => variant.condition === "refurbished" && variant.stock > 0,
      ),
    ).length,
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
      {/* Sur téléphone, la place des néons de chaque côté (NeonFrame). */}
      <div className="mb-8 text-center max-sm:px-9">
        <div className="flex items-center justify-center gap-3">
          <span className="rule-gradient w-4 sm:w-16" aria-hidden="true" />
          <RisingTitle id="families-title" className="text-[clamp(1rem,5.1vw,1.25rem)] max-sm:max-w-[9.5em] text-balance sm:text-3xl" title="Ce que dit la fiche d'une occasion" />
          <span
            className="rule-gradient w-4 sm:w-16"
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
              className="card neon-deco neon-plain flex flex-col items-center gap-2 p-3 text-center sm:flex-row sm:items-start sm:gap-4 sm:p-4 sm:text-left"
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
