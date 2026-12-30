"use client";

import Link from "next/link";
import { type CSSProperties, memo, useState } from "react";
import { ArrowRightIcon } from "@/components/ui/icons";
import type { Palette } from "@/config/colors";
import ProductCardView from "@/features/products/ProductCard";
import { arrivalChips } from "@/features/products/arrivalChips";
import type { ProductCard } from "@/types/api";
import ArrivalsCarousel from "./ArrivalsCarousel";
import { type ArrivalType, stripOn } from "./arrivalTypes";
import { useTabSwitch } from "@/lib/useTabSwitch";

// `memo` : quand seul l'onglet change de couleur, les 36 cartes de la bande ne sont pas recalculées.
const Strip = memo(ArrivalsCarousel);

export type ArrivalGroup = Omit<ArrivalType, "path"> & { products: ProductCard[] };

// Les derniers arrivages, un type de produit à la fois (22/12, demande de Mehdi). Une seule bande est dessinée : trois l'une
// sous l'autre allongeraient l'accueil d'un écran et tripleraient les cartes, déjà la partie la plus lourde de la page.
export default function LatestTabs({ groups, palette }: { groups: ArrivalGroup[]; palette: Palette }) {
  const [chosen, setChosen] = useState(groups[0].slug);
  // Le type choisi peut disparaître (plus de stock) quand la page se rafraîchit : on revient au premier.
  const current = groups.find(({ slug }) => slug === chosen) ?? groups[0];
  // La pastille part au toucher, puis la bande quittée et la nouvelle glissent ensemble (26/12).
  const { shown, left, direction, row, pill } = useTabSwitch(groups.map(({ slug }) => slug), current.slug);
  // La quittée reste affichée le temps de sortir : les deux sont là, chacune avec sa clé, sans être reconstruites.
  const panels = groups.filter(({ slug }) => slug === shown || slug === left);

  return (
    <div className="space-y-6">
      {/* Sur un petit téléphone, c'est le texte qui rétrécit avec l'écran, pas l'espace autour : les puces gardent la même allure. */}
      {groups.length > 1 ? (
        <div ref={row} role="group" aria-label="Type de produit" className="segmented arrival-tabs mx-auto max-w-sm [&>button]:min-h-11 max-sm:[&>button]:text-[clamp(0.625rem,3.2vw,0.75rem)] sm:max-w-full">
          <span ref={pill} className="arrival-pill" aria-hidden="true" />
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
      <div className="arrival-stage" style={{ "--from": direction } as CSSProperties}>
        {panels.map((group) => {
          const strip = stripOn(group.products.length);
          const leaving = group.slug !== shown;
          return (
            // `key` : un autre type repart du début, avec sa propre boucle.
            <div key={group.slug} className="arrival-panel" inert={leaving} data-state={leaving ? "out" : left ? "in" : undefined}>
              {strip === "nowhere" ? null : (
                <div className={strip === "phone" ? "sm:hidden" : undefined}>
                  <Strip products={group.products} kind={group.kind} palette={palette} />
                </div>
              )}
              {strip === "everywhere" ? null : (
                <div className={strip === "phone" ? "max-sm:hidden" : undefined}>
                  {/* Trop peu pour défiler : les mêmes cartes, à la même taille, posées au milieu du même bloc (ArrivalsCarousel). */}
                  <div className="sm:px-3 lg:px-11 xl:-mx-10">
                    <div className="card cards-shelf lg:-mx-6">
                      <ul className="arrival-cards flex flex-wrap justify-center gap-3 sm:gap-4">
                        {group.products.map((product) => (
                          <li key={product.arrivalVariantId ?? product.id} className="flex min-w-[150px] basis-[46vw] sm:basis-[270px]">
                            <ProductCardView product={product} sizes="(min-width: 640px) 270px, 46vw" deco even palette={palette} chips={arrivalChips(product, group.kind)} />
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {/* Après les produits (22/12) : le client a vu les derniers, on lui propose tous ceux du même type. Le même bouton
          bleu que celui du hero (demande de Mehdi). Les deux traits du titre le rattachent à la section : seul, il flottait
          sous les boutons des cartes. Sur téléphone il prend déjà presque toute la largeur. */}
      <div className="flex items-center justify-center gap-5 pt-2 sm:pt-5">
        <span className="rule-gradient hidden max-w-40 flex-1 [mask-image:linear-gradient(to_left,black_75%,transparent)] sm:block" aria-hidden="true" />
        <Link href={`/boutique/${current.slug}`} className="btn btn-primary max-sm:min-h-12 max-sm:px-8">
          {current.allLabel}
          <ArrowRightIcon size={18} />
        </Link>
        <span className="rule-gradient hidden max-w-40 flex-1 [mask-image:linear-gradient(to_right,black_75%,transparent)] sm:block" aria-hidden="true" />
      </div>
    </div>
  );
}
