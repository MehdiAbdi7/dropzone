import RisingWords from "@/features/home/RisingWords";

// Le titre d'une page du menu : entre deux traits dégradés, comme les titres de section de l'accueil (19/12, demande de
// Mehdi). Un seul composant, pour que toutes les pages aient le même.
// Ses mots montent à l'arrivée sur la page, comme le titre de l'accueil (22/12).
export default function PageTitle({ title }: { title: string }) {
  // Un titre long passe sur deux lignes sur téléphone : les traits partiraient aux bords, loin du texte.
  const rule = `rule-gradient shrink-0 sm:w-20 ${title.length > 22 ? "max-sm:hidden" : "w-4"}`;
  return (
    <div className="flex items-center justify-center gap-3 sm:gap-4">
      <span className={rule} aria-hidden="true" />
      {/* `text-balance` : un titre long se coupe en deux lignes de même longueur. */}
      <h1 aria-label={title} className="text-[clamp(1.5rem,7vw,1.875rem)] text-balance sm:text-4xl">
        <RisingWords text={title} />
      </h1>
      <span className={`${rule} -scale-x-100`} aria-hidden="true" />
    </div>
  );
}
