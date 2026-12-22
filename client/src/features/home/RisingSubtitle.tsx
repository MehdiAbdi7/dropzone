import RisingWords from "./RisingWords";
import RiseOnView from "./RiseOnView";

// Le sous-titre d'un titre animé (22/12) : les mêmes mots qui montent, juste après le titre et plus serrés (`rise-soft`,
// hero-intro.css), car une phrase a plus de mots qu'un titre. Le texte entier est réservé au lecteur d'écran.
// `onView` : plus bas dans la page, il attend qu'on arrive dessus. En haut de page, ou dans un bloc qui attend déjà
// (RiseOnView), il n'en a pas besoin.
export default function RisingSubtitle({ text, className = "", onView = false }: { text: string; className?: string; onView?: boolean }) {
  const classes = `rise-soft ${className}`;
  const words = (
    <>
      <span className="sr-only">{text}</span>
      <RisingWords text={text} />
    </>
  );
  return onView ? (
    <RiseOnView as="p" className={classes}>
      {words}
    </RiseOnView>
  ) : (
    <p className={classes}>{words}</p>
  );
}
