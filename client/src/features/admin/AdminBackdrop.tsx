import { NeonSides, fadeToward } from "@/features/home/NeonLines";

// La déco bleue et rouge de la boutique, sur le fond de toutes les pages du back-office (30/11, demande de Mehdi) : les traits de
// néon de l'accueil (NeonSides), rouges à gauche, bleus à droite, en fondu vers le milieu.
// Deux boîtes imbriquées, et c'est voulu :
//  - la boîte extérieure couvre toute la page (`absolute inset-0`) et coupe ce qui dépasse avec `overflow-clip`. On n'utilise pas
//    `overflow-hidden` ici : il ferait de la boîte un conteneur de défilement et casserait le `sticky` de la boîte intérieure ;
//  - la boîte intérieure fait la hauteur de l'écran et reste collée en haut (`sticky top-0 h-svh`) : les traits suivent
//    pendant le défilement au lieu de s'étirer sur une page très longue (leur taille dépend de la hauteur de leur boîte).
// `pointer-events-none` : le décor ne bloque aucun clic. Il est derrière le contenu (voir le layout : le contenu est en `z-10`).
// Taille et fondu comme sur la boutique, mais en retrait (30/11, remarque de Mehdi : la déco ne doit pas être ce qui attire le
// plus l'œil par rapport au contenu de la page) : `opacity-40` baisse l'éclat des traits et de leur halo, le contenu garde
// le contraste le plus fort.
export default function AdminBackdrop() {
  const strip = "absolute inset-y-0 hidden w-[min(24rem,28vw)] overflow-hidden opacity-40 lg:block";
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-clip">
      <div className="sticky top-0 h-svh">
        <div className={`${strip} left-0`} style={fadeToward("right")}>
          <NeonSides id="admin-left" side="left" />
        </div>
        <div className={`${strip} right-0`} style={fadeToward("left")}>
          <NeonSides id="admin-right" side="right" />
        </div>
      </div>
    </div>
  );
}
