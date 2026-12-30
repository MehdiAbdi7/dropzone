import { afterEach, describe, expect, it, vi } from "vitest";
import { forgetCatalog, keepRepairs, warmCatalog } from "./catalog";

const COLOR = "https://res.cloudinary.com/demo/image/upload/v1/s24-violet.jpg";

// Le navigateur réduit à ce que la préparation utilise : un cache en mémoire, le stockage, le réseau.
function fakeBrowser() {
  const stores = new Map<string, Map<string, Response>>();
  const open = async (name: string) => {
    const store = stores.get(name) ?? new Map<string, Response>();
    stores.set(name, store);
    const keyOf = (request: Request | string) => (typeof request === "string" ? request : request.url);
    return {
      match: async (request: Request | string) => store.get(keyOf(request))?.clone(),
      put: async (request: Request | string, response: Response) => void store.set(keyOf(request), response),
      keys: async () => [],
    };
  };
  const answers: Record<string, unknown> = {
    "/api/categories": { data: [{ slug: "smartphones", kind: "phone", productCount: 1 }] },
    "/api/series?category=smartphones": { data: [] },
    "/api/admin/repairs?stage=new": { data: [{ id: 7 }] },
    "/api/admin/variants?category=smartphones&limit=200": { data: [{ image: COLOR }, { image: null }] },
  };
  const fetched: string[] = [];
  const caches = { open, delete: async (name: string) => stores.delete(name) };
  vi.stubGlobal("window", { caches });
  vi.stubGlobal("caches", caches);
  vi.stubGlobal("navigator", { onLine: true });
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {}, removeItem: () => {} });
  vi.stubGlobal("fetch", async (url: string) => {
    fetched.push(url);
    return Response.json(answers[url] ?? { data: [] });
  });
  return { fetched, stores };
}

describe("les photos des coloris gardées pour le hors ligne", () => {
  afterEach(async () => {
    await forgetCatalog();
    vi.unstubAllGlobals();
  });

  it("garde la photo de la couleur de chaque appareil en stock", async () => {
    const { stores } = fakeBrowser();
    await warmCatalog();
    expect([...(stores.get("dropzone-photos-v2")?.keys() ?? [])]).toContain(COLOR);
  });
});

describe("les réparations gardées pour le hors ligne", () => {
  afterEach(async () => {
    await forgetCatalog();
    vi.unstubAllGlobals();
  });

  it("garde les deux listes, les compteurs et chaque fiche ouverte à l'atelier", async () => {
    const { stores } = fakeBrowser();
    await keepRepairs();
    const kept = [...(stores.get("dropzone-catalog-v1")?.keys() ?? [])].map((url) => url.replace("https://catalogue.local", ""));
    expect(kept.sort()).toEqual(["/admin/repairs/7", "/admin/repairs/counts", "/admin/repairs?stage=new", "/admin/repairs?stage=ongoing", "/admin/repairs?stage=today"]);
  });
});
