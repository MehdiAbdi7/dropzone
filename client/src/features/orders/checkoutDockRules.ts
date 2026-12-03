// Les règles de la barre collée en bas de la page Commander, sur téléphone (03/12). Elle garde le total sous les yeux et
// mène au bloc de validation ; elle s'efface dès que ce bloc est là, et pendant la saisie.

// La hauteur que la barre couvre, un peu large : un bloc visible seulement derrière elle n'est pas « à l'écran ».
const DOCK_COVER = 120;

export function showCheckoutDock({
  validationTop,
  viewportHeight,
  typing,
}: {
  // Le haut du bloc de validation, mesuré depuis le haut de l'écran (négatif une fois dépassé).
  validationTop: number;
  viewportHeight: number;
  typing: boolean;
}) {
  return !typing && validationTop > viewportHeight - DOCK_COVER;
}

const NO_KEYBOARD = ["radio", "checkbox", "button", "submit"];

// Un champ qui ouvre le clavier du téléphone. Une liste ouvre son propre sélecteur, pas le clavier.
export function isTypingField(element: { tagName: string; type?: string }) {
  if (element.tagName === "TEXTAREA") return true;
  return element.tagName === "INPUT" && !NO_KEYBOARD.includes(element.type ?? "text");
}
