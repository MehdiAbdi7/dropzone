import TypedText from "./TypedText";
import TypeOnView from "./TypeOnView";

// Un titre de section qui s'écrit quand on arrive dessus (20/12). Le texte entier est en `aria-label` : un lecteur
// d'écran ne l'épelle pas.
export default function TypedTitle({ id, className, title }: { id: string; className: string; title: string }) {
  return (
    <TypeOnView as="h2" id={id} className={className} label={title}>
      <TypedText text={title} />
    </TypeOnView>
  );
}
