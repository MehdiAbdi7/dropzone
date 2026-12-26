import { uploadedPhotoId } from "../../config/cloudinaryUrl.js";
import { prisma } from "../../config/db.js";
import { destroyPhotos } from "../products/soldMedia.service.js";

// Les logos envoyés par le gérant qu'une marque vient de quitter (remplacés ou supprimés) partent de Cloudinary (26/12, demande
// de Mehdi). À appeler APRÈS l'écriture en base : un logo dont une autre marque se sert encore reste.
export async function releaseLogos(logoUrls: (string | null | undefined)[]): Promise<void> {
  const uploaded = [...new Set(logoUrls)].filter((url): url is string => uploadedPhotoId(url) !== null);
  if (uploaded.length === 0) {
    return;
  }
  const where = { logoUrl: { in: uploaded } };
  const select = { logoUrl: true };
  const [brands, makers] = await Promise.all([prisma.brand.findMany({ where, select }), prisma.accessoryMaker.findMany({ where, select })]);
  const used = new Set([...brands, ...makers].map(({ logoUrl }) => logoUrl));
  await destroyPhotos(uploaded.filter((url) => !used.has(url)).map(uploadedPhotoId));
}
