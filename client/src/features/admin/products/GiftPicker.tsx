"use client";

import { useMemo, useState } from "react";
import BrandLogo from "@/components/ui/BrandLogo";
import ProductImage from "@/components/ui/ProductImage";
import type { GiftOption } from "@/features/admin/api/productsApi";
import SearchField from "@/features/admin/ui/SearchField";
import Window, { WindowBody, WindowHead } from "@/features/admin/ui/Window";
import { formatPrice } from "@/lib/format";
import { giftMakers, giftSections, giftTypes, NO_GIFT_FILTER, visibleGifts, type GiftChoice } from "./giftFilters";

// La fenêtre « Choisir un cadeau » (29/11, demande de Mehdi : la liste déroulante ne montrait même pas tous les accessoires).
// Le même tri que la page Accessoires de la Boutique : le type (Coques, Verres incassables…), puis la marque du type quand il
// en a, plus une recherche. Un accessoire montre ses variantes (modèle de téléphone, couleur…) avec leur prix et leur stock, et
// un bouton « Offrir » par variante. La fenêtre reste ouverte : on peut offrir une coque et un verre d'affilée.
export default function GiftPicker({
  open,
  options,
  offeredIds,
  onOffer,
  onClose,
}: {
  open: boolean;
  options: GiftOption[];
  // Les variantes déjà offertes avec ce produit : leur bouton est coché.
  offeredIds: number[];
  onOffer: (id: number) => void;
  onClose: () => void;
}) {
  const [filters, setFilters] = useState(NO_GIFT_FILTER);

  const types = useMemo(() => giftTypes(options), [options]);
  const makers = useMemo(() => giftMakers(options, filters.type), [options, filters.type]);
  const sections = useMemo(() => giftSections(visibleGifts(options, filters)), [options, filters]);
  const count = sections.reduce((sum, section) => sum + section.products.length, 0);

  return (
    <Window
      open={open}
      label="Choisir un accessoire à offrir"
      onClose={onClose}
      end={
        <button type="button" className="btn btn-primary" onClick={onClose}>
          Terminé
        </button>
      }
    >
      <WindowHead title="Choisir un accessoire à offrir" onClose={onClose}>
        <SearchField label="Chercher un accessoire" placeholder="Chercher un accessoire…" value={filters.query} onChange={(query) => setFilters({ ...filters, query })} />
        <PillRow
          label="Type"
          allLabel={`Tous les types (${types.reduce((sum, type) => sum + type.count, 0)})`}
          choices={types}
          value={filters.type}
          onChange={(type) => setFilters({ ...filters, type, maker: null })}
        />
        {makers.length > 0 ? (
          <PillRow
            label="Marque"
            allLabel="Toutes les marques"
            choices={makers}
            value={filters.maker}
            onChange={(maker) => setFilters({ ...filters, maker })}
          />
        ) : null}
      </WindowHead>
      <WindowBody>
        <p role="status" className="text-sm text-ink-muted">
          {count} accessoire{count > 1 ? "s" : ""}
        </p>
        {sections.length === 0 ? <p className="text-ink-muted">Aucun accessoire ne correspond.</p> : null}
        {sections.map((section) => (
          <section key={section.type.slug} aria-labelledby={`gift-type-${section.type.slug}`} className="space-y-3">
            <h3 id={`gift-type-${section.type.slug}`} className="text-base">
              {section.type.name}
            </h3>
            <ul className="grid gap-3 sm:grid-cols-2">
              {section.products.map((product) => (
                <li key={product.productId} className="flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
                  <div className="flex items-center gap-3 border-b border-line p-3">
                    <span className="relative block h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-surface-2">
                      <ProductImage src={product.image} alt="" sizes="56px" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm leading-snug font-semibold">{product.name}</span>
                      {product.maker ? <span className="text-xs text-ink-muted">{product.maker.name}</span> : null}
                    </span>
                  </div>
                  <ul className="divide-y divide-line">
                    {product.variants.map((variant) => {
                      const offered = offeredIds.includes(variant.id);
                      return (
                        <li key={variant.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                          <span className="min-w-0 flex-1">
                            <span className="block">{variant.details || "Standard"}</span>
                            <span className="text-xs text-ink-muted tabular-nums">
                              {formatPrice(variant.price)} · stock {variant.stock}
                            </span>
                          </span>
                          <button
                            type="button"
                            className="btn btn-secondary btn-small"
                            disabled={offered}
                            onClick={() => onOffer(variant.id)}
                          >
                            {offered ? "Offert" : "Offrir"}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </WindowBody>
    </Window>
  );
}

// Une rangée de pastilles : « Tous » puis une par valeur, avec le nombre d'accessoires. Le choix est en bleu, comme dans la
// fenêtre d'achat d'un accessoire.
function PillRow({
  label,
  allLabel,
  choices,
  value,
  onChange,
}: {
  label: string;
  allLabel: string;
  choices: GiftChoice[];
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  const pill = (chosen: boolean) =>
    `inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold transition-colors ${
      chosen ? "border-blue bg-blue-soft" : "border-line hover:border-blue-ink"
    }`;
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
      <span className="sr-only">{label}</span>
      <button type="button" aria-pressed={value === null} className={pill(value === null)} onClick={() => onChange(null)}>
        {allLabel}
      </button>
      {choices.map((choice) => (
        <button
          key={choice.slug}
          type="button"
          aria-pressed={value === choice.slug}
          className={pill(value === choice.slug)}
          onClick={() => onChange(choice.slug)}
        >
          {choice.logoUrl ? <BrandLogo url={choice.logoUrl} size={16} width={choice.logoUrl.startsWith("/brands/") ? 34 : 16} /> : null}
          {choice.name} <span className="text-ink-muted tabular-nums">{choice.count}</span>
        </button>
      ))}
    </div>
  );
}
