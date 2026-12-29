// Les informations légales du magasin (loi 18-05, article 11). En démo, les vraies
// valeurs ne sont pas connues : le jour de l'accord avec DropZone, seul ce fichier change.
const TO_PROVIDE = "Fournie par DropZone après accord";

// Une valeur reprise au milieu d'une phrase : seule sa première lettre passe en minuscule (« DropZone » garde ses majuscules).
export const inSentence = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

export const STORE_INFO = {
  name: "DropZone",
  // Ce que DropZone vend vraiment (relevé Instagram du 04/11) : pas d'audiovisuel.
  tagline: "Laptops, smartphones et tablettes, sélectionnés d'Europe",
  town: "Vieux Kouba",
  city: "Alger",
  instagram: "https://www.instagram.com/dropzone.officiel/",
  instagramHandle: "@dropzone.officiel",
  phones: {
    smartphones: "07 95 13 19 17",
    laptops: "05 50 61 12 57",
  },
  email: TO_PROVIDE,
  address: `Vieux Kouba, Alger (${inSentence(TO_PROVIDE)} : adresse exacte)`,
  nif: TO_PROVIDE,
  commerceRegister: TO_PROVIDE,
  // Les durées du magasin : 3 mois sur un PC d'occasion, 6 mois sur un PC neuf ou un téléphone d'occasion,
  // 12 mois sur le neuf. La durée exacte est sur chaque fiche et sur la commande.
  warranty: "De 3 à 12 mois selon l'appareil, indiquée sur sa fiche et sur la commande",
  returns: TO_PROVIDE,
  deliveryDelay: "2 à 5 jours ouvrés selon la wilaya (à confirmer par DropZone)",
  confirmation: "Le magasin vous appelle pour confirmer la commande avant l'expédition (à confirmer par DropZone).",
};
