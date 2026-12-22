import { FREE_SHIPPING_LABEL } from "@/config/shipping";
import { inSentence, STORE_INFO } from "@/config/storeInfo";
import RisingTitle from "./RisingTitle";

// Les questions fréquentes, sous les avis (19/12, demande de Mehdi). Les réponses reprennent ce que disent déjà les
// conditions de vente et storeInfo.ts : rien de nouveau n'est promis ici.
const QUESTIONS = [
  {
    question: "Comment connaître l'état d'un appareil d'occasion ?",
    answer:
      "Sa fiche indique sa note d'état, la santé de sa batterie, les pièces remplacées (d'origine ou compatibles), ses défauts visibles, sa boîte d'origine ou non et ses limitations de fonctionnement.",
  },
  { question: "Les appareils sont-ils garantis ?", answer: `Oui. ${STORE_INFO.warranty}.` },
  {
    question: "Livrez-vous dans ma wilaya, et en combien de temps ?",
    answer: `Nous livrons dans les 69 wilayas, délai de ${STORE_INFO.deliveryDelay}. ${FREE_SHIPPING_LABEL}`,
  },
  {
    question: "Comment se fait le paiement ?",
    answer: "En espèces, à la livraison. Vous ne payez rien au moment de commander.",
  },
  {
    question: "Que se passe-t-il après ma commande ?",
    answer: `${STORE_INFO.confirmation} Vous pouvez ensuite la suivre sur la page Suivi.`,
  },
  {
    question: "Puis-je annuler ma commande ?",
    answer: "Oui, tant qu'elle n'est pas expédiée, en appelant le magasin.",
  },
  {
    question: "Où se trouve le magasin ?",
    answer: `À ${STORE_INFO.town}, ${STORE_INFO.city}. Smartphones : ${STORE_INFO.phones.smartphones}. PC portables : ${inSentence(STORE_INFO.phones.laptops)}.`,
  },
];

// `<details>` / `<summary>` : le navigateur ouvre et ferme la réponse tout seul, au clic comme au clavier, sans JavaScript.
// Le même `name` sur tous : en ouvrir une referme la précédente.
export default function Faq() {
  return (
    <section aria-labelledby="faq-title" className="container-page space-y-6 pb-14">
      <div className="flex items-center justify-center gap-3 sm:gap-4">
        <span className="rule-gradient w-4 shrink-0 sm:w-16" aria-hidden="true" />
        <RisingTitle id="faq-title" className="text-center text-2xl sm:text-3xl" title="Questions fréquentes" />
        <span className="rule-gradient w-4 shrink-0 -scale-x-100 sm:w-16" aria-hidden="true" />
      </div>
      <div className="mx-auto max-w-3xl space-y-3">
        {QUESTIONS.map(({ question, answer }) => (
          <details key={question} name="faq" className="faq-item group card neon-deco">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-4 font-semibold [&::-webkit-details-marker]:hidden">
              {question}
              <span aria-hidden="true" className="shrink-0 text-2xl leading-none text-blue-ink transition-transform group-open:rotate-45">
                +
              </span>
            </summary>
            <p className="px-4 pb-4 text-sm text-ink-muted">{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
