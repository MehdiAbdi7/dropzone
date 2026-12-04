import type { Palette } from "@/config/colors";
import { publicFetch } from "@/lib/publicFetch";

// La palette de la boutique (GET /colors), lue par les Server Components et passée aux
// composants qui dessinent une pastille ou une lueur. Gardée comme le reste
// de la boutique (publicFetch.ts) : une teinte changée dans Listes refait les pages.
// API muette : une palette vide (des noms au lieu des pastilles, une lueur neutre).
export async function getPalette(): Promise<Palette> {
  return (await publicFetch<Palette>("/colors")) ?? {};
}
