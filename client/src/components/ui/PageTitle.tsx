import RisingWords from "@/features/home/RisingWords";

// Le titre d'une page du menu : entre deux traits dégradés, comme les titres de section de l'accueil (19/12, demande de
// Mehdi). Un seul composant, pour que toutes les pages aient le même.
// Ses mots montent à l'arrivée sur la page, comme le titre de l'accueil (22/12).
export default function PageTitle({ title }: { title: string }) {
  // Un titre long passe sur deux lignes sur téléphone : il y est écrit un peu plus petit, pour tenir entre les deux
  // traits sans s'en éloigner (23/12, demande de Mehdi : ils avaient disparu sur le suivi).
  const size = title.length > 22 ? "text-[clamp(1.25rem,6vw,1.875rem)]" : "text-[clamp(1.5rem,7vw,1.875rem)]";
  // Un titre sur plusieurs lignes garde toute la place libre : sa largeur est bornée à celle de ses lignes, pour que les traits restent
  // près du texte (31/12, demande de Mehdi). « Conditions générales de vente » tient sur une ligne sur ordinateur.
  const width = title.length > 30 ? "max-w-[8.5em] sm:max-w-[12em]" : title.length > 22 ? "max-lg:max-w-[10.5em]" : "";
  const rule = "rule-gradient w-4 shrink-0 sm:w-20";
  return (
    <div className="flex items-center justify-center gap-3 sm:gap-4">
      <span className={rule} aria-hidden="true" />
      {/* `text-balance` : un titre long se coupe en deux lignes de même longueur. */}
      <h1 aria-label={title} className={`${size} ${width} text-balance sm:text-4xl`}>
        <RisingWords text={title} />
      </h1>
      <span className={rule} aria-hidden="true" />
    </div>
  );
}
