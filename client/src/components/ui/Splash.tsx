import NeonLines from "@/features/home/NeonLines";

// Le logo au milieu des néons rouges et bleus du hero, avec leur lumière (26/12), et une barre qui se remplit (09/12, demande de Mehdi). Toujours dans
// la page, affiché seulement quand SplashScript a posé `data-splash` (styles/splash.css). Décoratif.
export default function Splash() {
  return (
    <div className="splash" aria-hidden="true">
      <div className="splash-stage">
        <NeonLines id="splash" halo />
        <div className="splash-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- un SVG local, à afficher tout de suite, sans optimiseur */}
          <img src="/logo-dropzone.svg" alt="" width={1480} height={420} className="splash-logo" />
          <div className="splash-bar">
            <div className="splash-bar-fill" />
          </div>
        </div>
      </div>
    </div>
  );
}
