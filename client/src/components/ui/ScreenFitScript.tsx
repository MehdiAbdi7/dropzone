// Un petit script lancé avant l'affichage (02/12) : il pose sur <html> la variable --screen-fit, un nombre de 0 (petit
// téléphone, 640 px de long ou moins : iPhone SE) à 1 (grand téléphone, 932 px ou plus : Pro Max). Le titre d'un produit la
// lit (color-viewer.css) pour s'ajuster à l'écran de CHAQUE téléphone.
//
// Pourquoi pas une unité de hauteur (svh, lvh, dvh) : le 25/11, elles faisaient grandir les affiches au premier défilement,
// quand la barre d'adresse se replie. `screen.height` est la taille PHYSIQUE de l'écran : elle ne change jamais pendant la
// visite, donc la taille est la même à l'arrivée et après le défilement. On prend le plus grand des deux côtés pour que ce
// soit pareil en portrait et en paysage. Écrit en texte brut, car il s'exécute avant React.
//
// --view-h et --view-w (23/12) : la fenêtre vraiment visible, barres du navigateur comprises, pour le hero de l'accueil
// (hero-intro.css). `screen.height` ne suffit pas : sur le même iPhone, Instagram laisse 90 px de plus que le navigateur.
// Mesurée à l'ouverture, puis seulement si la LARGEUR change (téléphone tourné) : le repli des barres au défilement ne
// change que la hauteur, il est donc ignoré. Une seconde mesure à la fin du chargement, si on est encore en haut : certains
// navigateurs intégrés donnent une première taille fausse. `data-short-screen` : un écran court (iPhone SE), où le hero
// laisse son sous-titre de côté. `data-tall-screen` (25/12) : un écran long, comme dans Instagram, où la Boutique a la place
// d'une ligne de plus au-dessus du modèle (model-parade.css).
const script = `try{(function(){var d=document.documentElement,w=0;function m(){if(!innerHeight||innerWidth===w)return;w=innerWidth;d.style.setProperty("--view-w",w);d.style.setProperty("--view-h",innerHeight);d.toggleAttribute("data-short-screen",w<640&&innerHeight<1.6*w);d.toggleAttribute("data-tall-screen",innerHeight>=1.85*w)}m();addEventListener("DOMContentLoaded",function(){if(scrollY<10){w=0;m()}});addEventListener("resize",m)})()}catch(e){}
try{var s=Math.max(screen.width,screen.height);document.documentElement.style.setProperty("--screen-fit",String(Math.min(Math.max((s-640)/(932-640),0),1)))}catch(e){}`;

export default function ScreenFitScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
