"use client";

import { useSearchParams } from "next/navigation";
import TrackChoice from "./TrackChoice";

// `?numero=` et `?type=` sont lus dans le navigateur (04/12) : lus par la page, ils obligeaient le serveur à la préparer
// à chaque visite, et l'onglet « Suivi » de la barre du bas attendait la réponse. La page est maintenant prête d'avance.
export default function TrackFromAddress() {
  const search = useSearchParams();
  const kind = search.get("type") === "reparation" ? "repair" : "order";
  const number = search.get("numero") ?? undefined;
  // Le téléphone du lien reçu par email (29/12) est après le « # » : il reste dans le navigateur, le serveur ne le lit jamais dans
  // l'adresse. La page préparée d'avance n'a pas d'adresse : rien à lire.
  const phone = typeof window === "undefined" ? undefined : (new URLSearchParams(window.location.hash.slice(1)).get("tel") ?? undefined);
  // `key` : un autre lien de suivi repart du formulaire qu'il demande.
  return <TrackChoice key={`${kind}:${number ?? ""}`} initialKind={kind} initialNumber={number} initialPhone={phone} />;
}
