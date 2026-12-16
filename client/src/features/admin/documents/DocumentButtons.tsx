"use client";

import { useState } from "react";
import PrintCopy from "@/components/ui/PrintCopy";
import { STORE_INFO } from "@/config/storeInfo";
import EditDialog from "@/features/admin/products/EditDialog";
import { useInvoiceSettingsQuery } from "@/features/admin/api/invoiceApi";
import type { Doc, Shop } from "@/lib/documents/documents";
import { drawDoc, heightMm, loadLogo } from "@/lib/documents/draw";
import { downloadDoc } from "@/lib/documents/pdf";

// Tant que les réglages n'ont pas été lus (premier passage sans réseau), le nom du magasin suffit.
const NO_SETTINGS: Shop = { shopName: STORE_INFO.name, address: "", phones: "", instagram: "", footerNote: "", fiscalMention: "" };

export type DocChoice = { name: string; build: (shop: Shop) => Doc };

// Les documents à remettre (10/12) : « Voir » pour les relire à l'écran (16/12), « Télécharger » partout, « Imprimer » en plus sur ordinateur (caché sur un écran
// tactile, où le navigateur imprime mal).
export default function DocumentButtons({ docs }: { docs: DocChoice[] }) {
  const { data: settings = NO_SETTINGS } = useInvoiceSettingsQuery();
  const [printing, setPrinting] = useState<{ image: string; width: number; height: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [preview, setPreview] = useState<{ name: string; image: string } | null>(null);

  async function show(name: string, doc: Doc) {
    setPreview({ name, image: drawDoc(doc, await loadLogo()).toDataURL("image/png") });
  }

  async function print(doc: Doc) {
    const canvas = drawDoc(doc, await loadLogo());
    setPrinting({ image: canvas.toDataURL("image/png"), width: doc.widthMm, height: heightMm(canvas) });
  }

  return (
    <div className="space-y-2">
      {docs.map(({ name, build }) => (
        <div key={name} className="flex flex-wrap items-center gap-2">
          <span className="w-full text-sm font-semibold sm:w-36">{name}</span>
          <button type="button" className="btn btn-secondary btn-small" aria-label={`Voir : ${name}`} onClick={() => show(name, build(settings))}>
            Voir
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            aria-label={`Télécharger : ${name}`}
            onClick={() => downloadDoc(build(settings)).then(() => setFailed(false), () => setFailed(true))}
          >
            Télécharger
          </button>
          <button type="button" className="btn btn-secondary btn-small pointer-coarse:hidden" aria-label={`Imprimer : ${name}`} onClick={() => print(build(settings))}>
            Imprimer
          </button>
        </div>
      ))}
      {failed ? (
        <p role="alert" className="field-error">
          Le fichier n&apos;a pas pu être créé. Réessayez avec du réseau.
        </p>
      ) : null}
      <EditDialog open={preview !== null} title={preview?.name ?? "Document"} size="sm" closeLabel="Fermer" onClose={() => setPreview(null)}>
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview.image} alt={preview.name} className="mx-auto block w-full max-w-sm rounded-lg bg-white" />
        ) : null}
      </EditDialog>
      {printing ? (
        <PrintCopy>
          {/* La page prend la taille du document : un ticket ne sort pas sur une feuille A4. */}
          <style>{`@page { size: ${printing.width}mm ${printing.height}mm; margin: 0 }`}</style>
          {/* Une image créée dans le navigateur : next/image n'a rien à optimiser ici. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={printing.image}
            alt=""
            style={{ width: `${printing.width}mm` }}
            onLoad={() => {
              window.addEventListener("afterprint", () => setPrinting(null), { once: true });
              window.print();
            }}
          />
        </PrintCopy>
      ) : null}
    </div>
  );
}
