import RisingWords from "./RisingWords";
import RiseOnView from "./RiseOnView";

// Un titre de section dont les mots montent quand on arrive dessus (22/12). Le texte entier est en `aria-label` : un lecteur
// d'écran le lit d'une traite.
export default function RisingTitle({ id, className, title }: { id: string; className: string; title: string }) {
  return (
    <RiseOnView as="h2" id={id} className={className} label={title}>
      <RisingWords text={title} />
    </RiseOnView>
  );
}
