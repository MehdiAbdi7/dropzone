// Envoie les photos des modèles que l'import a créés sans photo.
//   npm run stock:photos -- dossier            dit ce qui serait envoyé, sans rien écrire
//   npm run stock:photos -- dossier --apply    envoie
//
// Dans le dossier, le nom du fichier dit à qui va la photo :
//   xiaomi-redmi-15.webp                   la photo principale du modèle (son adresse dans le site)
//   xiaomi-redmi-15@Midnight Black.webp    la photo d'une couleur
// Une photo déjà en ligne n'est jamais remplacée : ce script comble des vides, le back-office fait le reste.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "../config/db.js";
import { sameColor } from "../modules/models/modelColors.js";
import { setColorPhoto } from "../modules/models/modelColorsAdmin.service.js";
import { replaceMainImage } from "../modules/products/productAdmin.service.js";

const [folder, ...flags] = process.argv.slice(2);
const apply = flags.includes("--apply");

async function main(): Promise<void> {
  if (!folder) throw new Error("Donne le dossier des photos : npm run stock:photos -- dossier");
  const files = (await readdir(folder)).filter((file) => /\.(webp|png)$/i.test(file)).sort();
  for (const file of files) {
    const [slug, color] = path.parse(file).name.split("@");
    const model = await prisma.deviceModel.findUnique({
      where: { slug },
      select: {
        id: true,
        colors: true,
        colorPhotos: { select: { color: true } },
        products: { select: { id: true, images: { select: { url: true }, orderBy: { position: "asc" }, take: 1 } }, take: 1 },
      },
    });
    const product = model?.products[0];
    if (!model || !product) {
      console.log(`${file} : modèle introuvable`);
      continue;
    }
    if (color && !model.colors.some((name) => sameColor(name, color))) {
      console.log(`${file} : couleur inconnue pour ce modèle`);
      continue;
    }
    // Un dessin par défaut du site (« /products/… ») n'est pas une photo.
    const filled = color
      ? model.colorPhotos.some((photo) => sameColor(photo.color, color))
      : Boolean(product.images[0] && !product.images[0].url.startsWith("/products/"));
    if (filled) {
      console.log(`${file} : a déjà une photo, laissée`);
      continue;
    }
    if (apply) {
      const upload = { buffer: await readFile(path.join(folder, file)) } as Express.Multer.File;
      await (color ? setColorPhoto(model.id, color, upload) : replaceMainImage(product.id, upload));
    }
    console.log(`${file} : ${apply ? "envoyée" : "à envoyer"}`);
  }
  if (!apply) console.log("Rien n'est envoyé. Relance avec --apply pour envoyer.");
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
