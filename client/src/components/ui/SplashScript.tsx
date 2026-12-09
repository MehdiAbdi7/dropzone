// L'animation d'ouverture (09/12) : lancée avant l'affichage, comme ThemeScript. Une seule fois par ouverture du site ou de
// l'application (sessionStorage), jamais entre deux pages. La durée est fixe : c'est un décor, elle n'attend pas le réseau.
// Sans JavaScript, ou si sessionStorage est refusé, l'attribut n'est pas posé et la page s'affiche directement.
// La durée est répétée dans styles/splash.css (--splash-time).
const script = `try{if(!sessionStorage.getItem("splash")){sessionStorage.setItem("splash","1");var d=document.documentElement;d.dataset.splash="on";setTimeout(function(){delete d.dataset.splash},2000)}}catch(e){}`;

export default function SplashScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
