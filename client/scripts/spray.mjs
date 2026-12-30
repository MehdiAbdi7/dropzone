// La peinture à la bombe, passée à sec, derrière le neuf et l'occasion de la Boutique (30/12, idée de Mehdi) : public/spray.webp. C'est un
// pochoir : l'image ne porte que la transparence, et la couleur passe à travers (model-parade.css). À relancer après une retouche : node scripts/spray.mjs, dans client/.
import sharp from "sharp";

// Un grain de peinture : 2 pixels de l'image, environ un à l'écran. Pas de goutte plus grosse : elle ferait sale.
const GRAIN = 2;

// Un hasard toujours identique : relancer le script redonne la même image.
let seed = 7;
function random() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}

const smooth = (value) => {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
};

// `cover` : l'épaisseur de la peinture en un point, de 0 à 1.
async function stencil(name, width, height, cover) {
  const pixels = Buffer.alloc(width * height * 4);
  for (let top = 0; top < height; top += GRAIN) {
    for (let left = 0; left < width; left += GRAIN) {
      const paint = cover(left, top);
      // Un voile léger partout, et des grains d'autant plus nombreux que la peinture est épaisse.
      const alpha = Math.round(255 * paint * (random() < paint * 0.85 ? 0.75 + random() * 0.25 : 0.45)
        + (random() < paint * 0.5 ? 90 * (1 - paint) : 0));
      for (let y = top; y < top + GRAIN; y++) for (let x = left; x < left + GRAIN; x++) pixels[(y * width + x) * 4 + 3] = Math.min(255, alpha);
    }
  }
  const { size } = await sharp(pixels, { raw: { width, height, channels: 4 } })
    .webp({ quality: 50, alphaQuality: 60, effort: 6 })
    .toFile(`public/${name}`);
  console.log(`public/${name} : ${Math.round(size / 1024)} Ko`);
}

// L'ovale : la peinture couvre le milieu, puis s'éclaircit en poudre jusqu'au bord.
await stencil("spray.webp", 640, 400, (x, y) => smooth((1 - Math.hypot((x - 320) / 320, (y - 200) / 200)) / 0.36));
