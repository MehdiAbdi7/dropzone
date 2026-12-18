import Logo from "@/components/ui/Logo";

// L'en-tête des visionneuses (couleurs, variantes) : le même que celui de l'affiche de la série et du choix Neuf ou
// Occasion (18/12, demande de Mehdi : « le titre et un conteneur toujours les mêmes »). Logo sur ordinateur, nom du
// modèle en grand, puis l'état choisi en capitales, toujours visible.
export default function ViewerHeader({ title, kicker }: { title: string; kicker: string }) {
  return (
    <header className="poster-header viewer-head relative px-4 text-center">
      <div className="poster-logo hidden md:block">
        <Logo />
      </div>
      <h1 className="poster-title poster-headline">{title}</h1>
      <p className="viewer-kicker text-xs tracking-[0.28em] text-ink-muted uppercase">{kicker}</p>
    </header>
  );
}
