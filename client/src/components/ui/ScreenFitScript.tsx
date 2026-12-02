// Un petit script lancé avant l'affichage (02/12) : il pose sur <html> la variable --screen-fit, un nombre de 0 (petit
// téléphone, 640 px de long ou moins : iPhone SE) à 1 (grand téléphone, 932 px ou plus : Pro Max). Les affiches de série la
// lisent (series-posters.css) pour ajuster la taille de leur photo, de leur titre et de leurs marges à l'écran de CHAQUE
// téléphone.
//
// Pourquoi pas une unité de hauteur (svh, lvh, dvh) : le 25/11, elles faisaient grandir les affiches au premier défilement,
// quand la barre d'adresse se replie. `screen.height` est la taille PHYSIQUE de l'écran : elle ne change jamais pendant la
// visite, donc la taille est la même à l'arrivée et après le défilement. On prend le plus grand des deux côtés pour que ce
// soit pareil en portrait et en paysage. Écrit en texte brut, car il s'exécute avant React.
const script = `try{var s=Math.max(screen.width,screen.height);document.documentElement.style.setProperty("--screen-fit",String(Math.min(Math.max((s-640)/(932-640),0),1)))}catch(e){}`;

export default function ScreenFitScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
