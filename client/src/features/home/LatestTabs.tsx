"use client";

import Link from "next/link";
import { memo, useDeferredValue, useState } from "react";
import { ArrowRightIcon } from "@/components/ui/icons";
import type { Palette } from "@/config/colors";
import ProductGrid from "@/features/products/ProductGrid";
import type { ProductCard } from "@/types/api";
import ArrivalsCarousel from "./ArrivalsCarousel";
import { type ArrivalType, stripOn } from "./arrivalTypes";

// `memo` : quand seul l'onglet change de couleur, les 36 cartes de la bande ne sont pas recalculées.
const Strip = memo(ArrivalsCarousel);

export type ArrivalGroup = Omit<ArrivalType, "path"> & { products: ProductCard[] };

// Les derniers arrivages, un type de produit à la fois (22/12, demande de Mehdi). Une seule bande est dessinée : trois l'une
// sous l'autre allongeraient l'accueil d'un écran et tripleraient les cartes, déjà la partie la plus lourde de la page.
export default function LatestTabs({ groups, palette }: { groups: ArrivalGroup[]; palette: Palette }) {
  const [chosen, setChosen] = useState(groups[0].slug);
  // Le type choisi peut disparaître (plus de stock) quand la page se rafraîchit : on revient au premier.
  const current = groups.find(({ slug }) => slug === chosen) ?? groups[0];
  // L'onglet passe en bleu tout de suite, la bande suit dès qu'elle est prête. Les deux ensemble, un téléphone construisait
  // 36 cartes avant de montrer quoi que ce soit : on croyait que le toucher n'avait pas marché. Si on change encore d'avis
  // pendant ce temps, React abandonne la bande en cours et prépare la dernière demandée.
  const group = useDeferredValue(current);
  const strip = stripOn(group.products.length);

  return (
    <div className="space-y-6">
      {/* Sur un petit téléphone, c'est le texte qui rétrécit avec l'écran, pas l'espace autour : les puces gardent la même allure. */}
      {groups.length > 1 ? (
        <div role="group" aria-label="Type de produit" className="segmented mx-auto max-w-sm [&>button]:min-h-11 max-sm:[&>button]:text-[clamp(0.625rem,3.2vw,0.75rem)] sm:max-w-full">
          {groups.map(({ slug, label, shortLabel }) => (
            <button key={slug} type="button" aria-pressed={slug === current.slug} onClick={() => setChosen(slug)}>
              {shortLabel ? (
                <>
                  <span className="sm:hidden">{shortLabel}</span>
                  <span className="max-sm:hidden">{label}</span>
                </>
              ) : (
                label
              )}
            </button>
          ))}
        </div>
      ) : null}
      {/* `key` : un autre type repart du début, avec sa propre boucle. */}
      <div aria-busy={group !== current} className={`transition-opacity duration-150 ${group === current ? "" : "opacity-40"}`}>
        {strip === "nowhere" ? null : (
          <div className={strip === "phone" ? "sm:hidden" : undefined}>
            <Strip key={group.slug} products={group.products} kind={group.kind} palette={palette} />
          </div>
        )}
        {strip === "everywhere" ? null : (
          <div className={strip === "phone" ? "max-sm:hidden" : undefined}>
            <ProductGrid products={group.products} wide />
          </div>
        )}
      </div>
      {/* Après les produits (22/12) : le client a vu les derniers, on lui propose tous ceux du même type. Le même bouton
          bleu que celui du hero (demande de Mehdi). Les deux traits du titre le rattachent à la section : seul, il flottait
          sous les boutons des cartes. Sur téléphone il prend déjà presque toute la largeur. */}
      <div className="flex items-center justify-center gap-5 pt-2 sm:pt-5">
        <span className="rule-gradient hidden max-w-40 flex-1 [mask-image:linear-gradient(to_left,black_75%,transparent)] sm:block" aria-hidden="true" />
        <Link href={`/boutique/${group.slug}`} className="btn btn-primary max-sm:min-h-12 max-sm:px-8">
          {group.allLabel}
          <ArrowRightIcon size={18} />
        </Link>
        <span className="rule-gradient hidden max-w-40 flex-1 [mask-image:linear-gradient(to_right,black_75%,transparent)] sm:block" aria-hidden="true" />
      </div>
    </div>
  );
}
