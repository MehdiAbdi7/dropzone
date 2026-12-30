import type { Metadata } from "next";
import type { ReactNode } from "react";
import { STATUS_LABELS, STATUS_STEPS } from "@/config/catalog";
import { FREE_SHIPPING_LABEL } from "@/config/shipping";
import { inSentence, STORE_INFO } from "@/config/storeInfo";
import NeonStage from "@/features/home/NeonStage";

export const metadata: Metadata = { title: "Conditions générales de vente" };

// Une rubrique : sa carte, son numéro dans un rond bleu.
function Section({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <section className="card neon-deco space-y-3 p-5">
      <h2 className="flex items-center gap-3 text-xl">
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-blue text-sm text-on-brand">
          {number}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

// Loi 18-05, articles 11 et 12 : ce que le client doit pouvoir lire avant de commander.
export default function TermsPage() {
  return (
    <NeonStage title="Conditions générales de vente">
      <div className="w-full max-w-3xl space-y-5 leading-relaxed">
        <p className="neon-box rounded-lg border border-amber bg-amber-soft p-4 text-center text-sm">
          Texte de démonstration, à valider par DropZone avant toute mise en service.
        </p>

        <Section number={1} title="Produits et prix">
          <p>
            Les prix sont en dinars algériens, toutes taxes comprises. La fiche de chaque occasion indique sa note
            d&apos;état, la santé de sa batterie, les pièces remplacées (d&apos;origine ou
            compatibles), ses défauts visibles, sa boîte d&apos;origine ou non, et ses limitations de fonctionnement. Les limitations doivent être acceptées avant la commande.
          </p>
        </Section>

        <Section number={2} title="Commande et confirmation">
          <p>
            La commande passe par trois étapes : le panier, le récapitulatif (prix, quantités et total, modifiables), puis
            la confirmation explicite. {STORE_INFO.confirmation}
          </p>
          <ul className="list-disc space-y-1 pl-5">
            {STATUS_STEPS.map((step) => (
              <li key={step.status}>
                <strong>{STATUS_LABELS[step.status]}</strong> : {step.text}
              </li>
            ))}
          </ul>
        </Section>

        <Section number={3} title="Livraison et paiement">
          <p>
            Livraison dans les 69 wilayas, délai de {STORE_INFO.deliveryDelay}. {FREE_SHIPPING_LABEL} Le paiement se fait
            en espèces à la livraison.
          </p>
        </Section>

        <Section number={4} title="Annulation, rétractation et retours">
          <p>
            Une commande peut être annulée tant qu&apos;elle n&apos;est pas expédiée, en appelant le magasin. Retours,
            échanges et remboursements : {inSentence(STORE_INFO.returns)}.
          </p>
        </Section>

        <Section number={5} title="Garantie et service après-vente">
          <p>{STORE_INFO.warranty}.</p>
        </Section>

        <Section number={6} title="Données personnelles">
          <p>
            Le nom, le téléphone et l&apos;adresse servent uniquement à livrer et à suivre la commande (loi 18-07). Le mot
            de passe d&apos;un compte est enregistré sous forme chiffrée et n&apos;est jamais lisible. L&apos;email, facultatif, sert uniquement
            à vous envoyer votre commande ou les nouvelles de votre réparation.
          </p>
        </Section>
      </div>
    </NeonStage>
  );
}
