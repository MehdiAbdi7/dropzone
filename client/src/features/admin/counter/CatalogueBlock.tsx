"use client";

import { useState } from "react";
import { GridIcon } from "@/components/ui/icons";
import CategoryArt from "@/features/categories/CategoryArt";
import { stagePhoto } from "@/features/home/stageLayout";
import { useShopCategoriesQuery } from "@/features/admin/api/shopPickerApi";
import type { TicketLine } from "@/features/admin/sales/ticket";
import type { CardActions } from "@/features/admin/sales/VariantPicker";
import { formatOptions } from "@/lib/format";
import CatalogueDialog from "./CatalogueDialog";

// Choisir un produit au Comptoir (23/12, demande de Mehdi) : un seul bloc, dont le bouton ouvre dans une fenêtre le parcours de
// la boutique. Aucun produit n'est étalé sur la page : elle reste au ticket. Tout le bloc se touche, et le produit choisi se
// pose sur le socle.
export default function CatalogueBlock({
  shown,
  message = "",
  failed = false,
  ...actions
}: CardActions & {
  // Le dernier produit ajouté au ticket ; sans lui, l'appareil du premier rayon.
  shown?: TicketLine;
  // Ce que le dernier scan de la douchette a donné.
  message?: string;
  failed?: boolean;
}) {
  const [open, setOpen] = useState(false);
  // Lues dès la page : la fenêtre s'ouvre déjà remplie.
  const { data: categories } = useShopCategoriesQuery();
  const cover = categories?.find((category) => category.productCount > 0);
  const photo = shown?.hit.image;
  // Le socle des rayons, avec une seule photo dessus : il ne bouge pas, seul l'appareil change.
  const art = photo ? { kind: "phone" as const, photos: [], fallbackImage: stagePhoto(photo) } : cover;

  return (
    <>
      <section aria-label="Catalogue" className="till-catalog neon-deco">
        <span className="till-art">
          {/* `key` : un autre produit rejoue l'arrivée sur le socle. */}
          {art ? <CategoryArt key={photo ? shown?.reference : "cover"} category={art} fill={0.92} sizes="(min-width: 1024px) 480px, 45vw" eager offline /> : null}
        </span>
        <div className="till-choose">
          <h2>{shown ? shown.name : "Choisir un produit"}</h2>
          <p role="status" className="till-note" data-active={message !== ""} data-failed={failed}>
            {message || (shown ? formatOptions(shown.options) : "Ou scannez une étiquette, l'article s'ajoute tout seul.")}
          </p>
          <button type="button" className="btn btn-primary till-open" onClick={() => setOpen(true)}>
            <GridIcon size={18} />
            Ouvrir le catalogue
          </button>
        </div>
      </section>
      <CatalogueDialog open={open} onClose={() => setOpen(false)} message={message} {...actions} />
    </>
  );
}
