// Sous chaque saisie de code (12/12) : l'adresse de la boutique est neuve, le code tombe souvent dans les indésirables.
// Dans un encadré à part : à la fin du paragraphe, personne ne le lisait.
export default function SpamHint() {
  return (
    <p className="rounded-lg border border-line bg-surface-2 p-3 text-sm">
      Code introuvable ? Regardez dans vos <strong>courriers indésirables (spams)</strong>.
    </p>
  );
}
