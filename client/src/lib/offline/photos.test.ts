import { describe, expect, it, vi } from "vitest";
import { keepPhoto, photoSummary, photoUsage, smallPhoto, type PhotoStore } from "./photos";

const PHOTO = "https://res.cloudinary.com/demo/image/upload/v17/dropzone/series/a.webp";

// Un faux Cache Storage : une table adresse → réponse, comme le vrai (match, put, keys).
function fakeStore() {
  const entries = new Map<string, Response>();
  const store: PhotoStore = {
    match: async (url) => entries.get(String(url))?.clone(),
    put: async (url, response) => void entries.set(String(url), response),
    keys: async () => [...entries.keys()].map((url) => new Request(url)),
  };
  return { store, entries };
}

const answer = (text = "image") => vi.fn(async () => new Response(text));
const always = () => true;

describe("smallPhoto", () => {
  it("demande à Cloudinary une version réduite en webp", () => {
    expect(smallPhoto(PHOTO)).toBe("https://res.cloudinary.com/demo/image/upload/c_limit,w_600,h_600,q_auto,f_webp/v17/dropzone/series/a.webp");
  });
  it("ne garde ni les fichiers du site ni les adresses d'ailleurs", () => {
    expect(smallPhoto("/brands/apple.svg")).toBeNull();
    expect(smallPhoto("https://exemple.com/image/upload/a.webp")).toBeNull();
  });
});

describe("keepPhoto", () => {
  it("range la version réduite sous l'adresse de la photo d'origine", async () => {
    const { store, entries } = fakeStore();
    const fetcher = answer();
    expect(await keepPhoto(store, PHOTO, always, fetcher)).toBe("kept");
    expect([...entries.keys()]).toEqual([PHOTO]);
    // « cors » : une réponse opaque compterait pour plusieurs Mo dans le quota.
    expect(fetcher).toHaveBeenCalledWith(smallPhoto(PHOTO), { mode: "cors", credentials: "omit" });
  });

  it("ne retélécharge jamais une photo déjà gardée", async () => {
    const { store } = fakeStore();
    await keepPhoto(store, PHOTO, always, answer());
    const fetcher = answer();
    expect(await keepPhoto(store, PHOTO, always, fetcher)).toBe("already");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("n'écrit rien si le catalogue a été oublié pendant le téléchargement", async () => {
    const { store, entries } = fakeStore();
    let valid = true;
    const fetcher = async () => {
      valid = false;
      return new Response("image");
    };
    expect(await keepPhoto(store, PHOTO, () => valid, fetcher)).toBe("ignored");
    expect(entries.size).toBe(0);
  });

  it("ne garde pas une réponse en erreur", async () => {
    const { store, entries } = fakeStore();
    await expect(keepPhoto(store, PHOTO, always, async () => new Response("", { status: 404 }))).rejects.toThrow("404");
    expect(entries.size).toBe(0);
  });
});

describe("photoUsage", () => {
  it("compte les photos et leur poids", async () => {
    const { store } = fakeStore();
    await keepPhoto(store, PHOTO, always, answer("12345"));
    await keepPhoto(store, `${PHOTO}?autre`, always, answer("123"));
    expect(await photoUsage(store)).toEqual({ count: 2, bytes: 8 });
  });
});

describe("photoSummary", () => {
  it("dit combien de photos et quelle place", () => {
    expect(photoSummary({ count: 0, bytes: 0 })).toBe("Aucune photo gardée.");
    expect(photoSummary({ count: 1, bytes: 12_000 })).toBe("1 photo gardée, moins de 0,1 Mo.");
    expect(photoSummary({ count: 212, bytes: 3_460_000 })).toBe("212 photos gardées, 3,5 Mo.");
  });
});
