import { describe, expect, it } from "vitest";
import type { Variant } from "@/types/api";
import { galleryOf, isInstagramLink, loupePlace, mediaSummary, shownMedia } from "./variantMediaRules";

// La vidéo d'un téléphone est le lien d'une story Instagram (27/11) : le site ne la lit pas, la tuile « Story » l'ouvre sur
// Instagram. Une ancienne vidéo Cloudinary garde son lecteur.
describe("isInstagramLink", () => {
  it("reconnaît un lien Instagram (story, Reel)", () => {
    expect(isInstagramLink("https://www.instagram.com/stories/dropzone.officiel/3812345678901234567/")).toBe(true);
    expect(isInstagramLink("https://www.instagram.com/reel/DgPh-ZvNLX9/")).toBe(true);
  });

  it("une ancienne vidéo Cloudinary ou un faux domaine n'est pas un lien Instagram", () => {
    expect(isInstagramLink("https://res.cloudinary.com/x/video/upload/a.mp4")).toBe(false);
    expect(isInstagramLink("https://instagram.com.evil.example/stories/x/1/")).toBe(false);
  });

  it("le résumé d'une fiche dit « la story » pour un lien Instagram et « la vidéo » pour un fichier", () => {
    const photo = { kind: "photo" as const, url: "p", posterUrl: null };
    expect(mediaSummary([photo, { kind: "video", url: "https://www.instagram.com/stories/a/12345/", posterUrl: null }])).toBe("1 photo et la story");
    expect(mediaSummary([photo, { kind: "video", url: "https://res.cloudinary.com/x/a.mp4", posterUrl: "a.jpg" }])).toBe("1 photo et la vidéo");
  });
});

// Ce que le client lit sur la fiche d'un appareil d'occasion : combien de photos et s'il y a une vidéo, avant d'ouvrir.
describe("mediaSummary", () => {
  const photo = { kind: "photo" as const, url: "p", posterUrl: null };
  const video = { kind: "video" as const, url: "v", posterUrl: "v.jpg" };

  it("compte les photos et signale la vidéo", () => {
    expect(mediaSummary([photo, photo, video])).toBe("2 photos et la vidéo");
    expect(mediaSummary([photo, video])).toBe("1 photo et la vidéo");
  });

  it("une photo, plusieurs photos, ou la vidéo seule", () => {
    expect(mediaSummary([photo])).toBe("1 photo");
    expect(mediaSummary([photo, photo, photo])).toBe("3 photos");
    expect(mediaSummary([video])).toBe("la vidéo");
  });

  it("rien à dire sans média, ou sans le champ (réponse d'une API plus ancienne)", () => {
    expect(mediaSummary([])).toBeNull();
    expect(mediaSummary(undefined)).toBeNull();
  });
});

// Les photos et la vidéo montrées sous le téléphone (26/11) : celles de la variante choisie, jamais celles de la couleur.
const video = { kind: "video" as const, url: "https://x/v.mp4", posterUrl: "https://x/v.jpg" };
const photo = { kind: "photo" as const, url: "https://x/p.webp", posterUrl: null };

const variants = [
  { reference: "A", media: [photo, video] },
  { reference: "B", media: [] },
  { reference: "C" },
] as unknown as Variant[];

describe("loupePlace", () => {
  // Cadre 400 x 300, photo posée en bas, centrée, avec 10 px de marge partout : 380 x 280 disponibles.
  const frame = { width: 400, height: 300 };
  const pad = { top: 10, right: 10, bottom: 10, left: 10 };

  it("se pose contre le bord droit d'un appareil étroit, à la hauteur de son haut", () => {
    // Photo 100 x 200 : affichée en 140 x 280, donc son bord droit est à 270.
    expect(loupePlace(frame, pad, { width: 100, height: 200 })).toEqual({ left: 274, top: 10 });
  });

  it("descend avec le haut d'un appareil large", () => {
    // Photo 400 x 200 : affichée en 380 x 190, donc son haut est à 100 ; la loupe reste dans le cadre.
    expect(loupePlace(frame, pad, { width: 400, height: 200 })).toEqual({ left: 370, top: 100 });
  });
});

describe("galleryOf", () => {
  const own = { kind: "photo" as const, url: "https://res.cloudinary.com/x/own.webp", posterUrl: null };
  const story = { kind: "video" as const, url: "https://www.instagram.com/stories/a/12345/", posterUrl: null };

  it("met la photo principale devant les photos de la variante, sans la story (un lien)", () => {
    expect(galleryOf("main.webp", [own, story])).toEqual([{ kind: "photo", url: "main.webp", posterUrl: null, main: true }, own]);
  });

  it("sans photo principale (dessin de remplacement), seulement les médias de la variante", () => {
    expect(galleryOf(null, [own])).toEqual([own]);
  });
});

describe("shownMedia", () => {
  it("rend les médias de la variante choisie, dans l'ordre", () => {
    expect(shownMedia(variants, "A")).toEqual([photo, video]);
  });

  it("rend rien tant qu'aucune variante n'est choisie", () => {
    expect(shownMedia(variants, null)).toEqual([]);
  });

  it("rend rien pour une référence inconnu, une variante sans média ou une réponse sans le champ", () => {
    expect(shownMedia(variants, "Z")).toEqual([]);
    expect(shownMedia(variants, "B")).toEqual([]);
    expect(shownMedia(variants, "C")).toEqual([]);
  });
});
