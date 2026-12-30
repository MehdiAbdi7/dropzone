// L'animation d'ouverture (09/12) : lancée avant l'affichage, comme ThemeScript. Une seule fois par ouverture du site ou de
// l'application (sessionStorage), jamais entre deux pages. La durée est fixe : c'est un décor, elle n'attend pas le réseau.
// Sans JavaScript, ou si sessionStorage est refusé, l'attribut n'est pas posé et la page s'affiche directement.
// La durée est répétée dans styles/splash.css (--splash-time).
// --splash-w et --splash-h (30/12) : la fenêtre mesurée UNE fois. Sur téléphone, elle change de taille pendant l'ouverture (barre
// d'état de l'application, page plus large un instant) : centré sur elle, le logo partait trop bas puis remontait.
const script = `try{if(!sessionStorage.getItem("splash")){sessionStorage.setItem("splash","1");var d=document.documentElement;if(innerHeight){d.style.setProperty("--splash-w",Math.min(innerWidth,screen.width)+"px");d.style.setProperty("--splash-h",Math.min(innerHeight,screen.height)+"px")}d.dataset.splash="on";setTimeout(function(){delete d.dataset.splash},2000)}}catch(e){}`;

export default function SplashScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
