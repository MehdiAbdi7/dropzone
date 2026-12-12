// La photo du reçu BaridiMob (12/12), réduite dans le navigateur du client avant l'envoi : une photo de téléphone (4 Mo)
// devient une image de 200 Ko environ. Rien ne passe par un service payant. Le serveur refuse de toute façon au-delà de 1 Mo.

export const RECEIPT_MAX_SIDE = 1200;
export const RECEIPT_MAX_BYTES = 1024 * 1024;

// Les dimensions d'une image qui tient dans un carré de `max` pixels, proportions gardées, jamais agrandie.
export function fitWithin(width: number, height: number, max: number = RECEIPT_MAX_SIDE): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

// Rend un JPEG réduit. Si le navigateur ne sait pas redessiner l'image (vieux téléphone), on garde le fichier d'origine
// seulement s'il passe sous la limite du serveur, sinon on le dit au client.
export async function shrinkReceipt(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = fitWithin(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas");
    // Un reçu PNG transparent ressortirait noir en JPEG : fond blanc d'abord.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
    if (blob) return blob;
  } catch {
    // On retombe sur le fichier d'origine ci-dessous.
  }
  if (file.size <= RECEIPT_MAX_BYTES) return file;
  throw new Error("Cette photo est trop lourde et votre téléphone n'a pas pu la réduire. Faites une capture d'écran du reçu à la place.");
}
