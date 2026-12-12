// Enregistre un fichier : la feuille de partage du téléphone quand elle sait envoyer un fichier (« Enregistrer
// l'image », galerie, messagerie), sinon un téléchargement. Sert au bon du client et au reçu BaridiMob du back-office.
export async function saveFile(blob: Blob, filename: string): Promise<void> {
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch (error) {
      // Fermer la feuille de partage n'est pas une erreur ; tout autre échec se rabat sur le téléchargement.
      if (error instanceof Error && error.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
