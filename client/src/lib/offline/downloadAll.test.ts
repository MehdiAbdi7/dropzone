import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const PHOTO = "https://res.cloudinary.com/demo/image/upload/v1/s24-violet.jpg";
const OTHER = "https://res.cloudinary.com/demo/image/upload/v1/s24-noir.jpg";

// Le navigateur réduit à ce que le téléchargement utilise : les caches en mémoire, le stockage, le réseau.
function fakeBrowser() {
  const stores = new Map<string, Map<string, Response>>();
  const keyOf = (request: Request | string) => (typeof request === "string" ? request : request.url);
  const open = async (name: string) => {
    const store = stores.get(name) ?? new Map<string, Response>();
    stores.set(name, store);
    return {
      match: async (request: Request | string) => store.get(keyOf(request))?.clone(),
      put: async (request: Request | string, response: Response) => void store.set(keyOf(request), response),
      keys: async () => [...store.keys()].map((url) => new Request(url)),
    };
  };
  const products = [{ id: 1 }, { id: 2 }];
  // Une réponse par adresse ; le reste rend une liste vide.
  const server = {
    catalog: 10,
    counts: { products: 2, orders: 0, openOrders: 0, repairs: 0, photos: 2 },
    changes: { count: 0, products: [] as number[], categories: [], series: [], seriesIds: [], queries: [] },
    answers: {
      "/api/admin/products?page=1&sort=recent": { data: products, pagination: { page: 1, pages: 1 } },
      "/api/admin/products?page=1&sort=recent&stock=in": { data: products, pagination: { page: 1, pages: 1 } },
      "/api/admin/products/1": { data: { deviceModel: null, image: PHOTO } },
      "/api/admin/products/2": { data: { deviceModel: null, image: OTHER } },
    } as Record<string, unknown>,
    asked: [] as string[],
  };
  const storage = new Map<string, string>();
  const caches = { open, delete: async (name: string) => stores.delete(name) };
  vi.stubGlobal("window", { caches, setTimeout, clearTimeout });
  vi.stubGlobal("caches", caches);
  vi.stubGlobal("navigator", { onLine: true });
  vi.stubGlobal("localStorage", { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => void storage.set(key, value), removeItem: (key: string) => void storage.delete(key) });
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (url.startsWith("/api/admin/offline/versions")) {
      const { catalog, changes, counts } = server;
      return Response.json({ data: { catalog, counts, orders: 1, repairs: 1, data: 1, ...(url.includes("since") ? { changes } : {}) } });
    }
    server.asked.push(url);
    if (!url.startsWith("/api")) return new Response("photo");
    const text = JSON.stringify(server.answers[url] ?? { data: [], pagination: { page: 1, pages: 1 } });
    const etag = `"${text}"`;
    if (new Headers(init?.headers).get("If-None-Match") === etag) return new Response(null, { status: 304 });
    return new Response(text, { headers: { ETag: etag } });
  });
  return { server, stores };
}

// Un module neuf à chaque fois : c'est une page rouverte. `build` : la version du site.
async function openSite(build = "site-1") {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_BUILD_ID", build);
  const site = await import("./downloadAll");
  const download = async (...parts: Parameters<typeof site.downloadParts>[0]) => {
    site.downloadParts(parts, "admin");
    await vi.waitFor(() => expect(Object.values(site.partStates()).some(site.isBusy)).toBe(false));
    // L'état est relu juste après.
    await site.refreshParts("admin");
  };
  return { ...site, download };
}

describe("« Télécharger le back-office », partie par partie", () => {
  let browser: ReturnType<typeof fakeBrowser>;
  beforeEach(() => {
    browser = fakeBrowser();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("le catalogue seul, puis les photos qu'il montre", async () => {
    const site = await openSite();
    await site.download("catalog");
    expect(site.partStates().catalog).toMatchObject({ status: "idle", news: false, failed: 0 });
    expect(site.partStates().catalog.at).toBeGreaterThan(0);
    expect(site.partStates().data.at).toBe(0);
    expect(site.partStates().photos).toMatchObject({ news: true, count: 2 });
    await site.download("photos");
    expect(site.partStates().photos).toMatchObject({ news: false, count: 0, size: 10, bytes: 10 });
    expect([...browser.stores.get("dropzone-photos-v2")!.keys()]).toEqual([PHOTO, OTHER]);
  });

  it("les photos demandées d'abord : le catalogue, qui dit lesquelles, passe avant", async () => {
    const site = await openSite();
    await site.download("photos");
    expect(site.partStates().catalog.at).toBeGreaterThan(0);
    expect(site.partStates().photos.size).toBe(10);
  });

  it("une photo effacée de Cloudinary n'est ni manquée ni redemandée", async () => {
    const real = fetch;
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (url.startsWith("https://")) asked.push(url);
      return url.endsWith("s24-noir.jpg") ? new Response("", { status: 404 }) : real(url, init);
    });
    const site = await openSite();
    await site.download("photos");
    expect(site.partStates().photos).toMatchObject({ status: "idle", news: false, failed: 0, size: 5 });
    asked.length = 0;
    await site.download("photos");
    expect(asked).toEqual([]);
  });

  it("une photo ratée est reprise toute seule ; si rien n'y fait, la raison est dite", async () => {
    // Sans attendre entre deux reprises.
    vi.stubGlobal("setTimeout", (work: () => void) => queueMicrotask(work));
    const real = fetch;
    let refusals = 1;
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => (url.endsWith("s24-noir.jpg") && refusals-- > 0 ? new Response("", { status: 429 }) : real(url, init)));
    const site = await openSite();
    await site.download("photos");
    expect(site.partStates().photos).toMatchObject({ status: "idle", failed: 0, size: 10 });
    refusals = Infinity;
    browser.stores.get("dropzone-photos-v2")!.delete(OTHER);
    await site.download("photos");
    expect(site.partStates().photos).toMatchObject({ status: "partial", failed: 1, reason: "code 429" });
  });

  it("le poids total est annoncé avant, et ne change jamais pendant", async () => {
    const site = await openSite();
    await site.refreshParts("admin");
    for (const part of site.partsFor("admin")) expect(site.partStates()[part].expected, part).toBeGreaterThan(0);
    const totals = { catalog: new Set<number>(), photos: new Set<number>() };
    site.subscribeParts(() => {
      for (const part of ["catalog", "photos"] as const) {
        const { status, expected } = site.partStates()[part];
        if (status === "running") totals[part].add(expected);
      }
    });
    await site.download("catalog", "photos");
    expect(totals.catalog.size).toBe(1);
    // Deux photos à prendre, au poids moyen.
    expect([...totals.photos]).toEqual([2 * 28_500]);
  });

  it("le poids annoncé suit la base : plus de produits et de photos, plus de Mo", async () => {
    const site = await openSite();
    const expected = async () => {
      await site.refreshParts("admin");
      const { catalog, photos, data } = site.partStates();
      return [catalog.expected, photos.expected, data.expected];
    };
    expect(await expected()).toEqual([2 * 8_600, 2 * 28_500, 30_000]);
    browser.server.counts = { products: 1000, orders: 500, openOrders: 5, repairs: 0, photos: 3000 };
    expect(await expected()).toEqual([1000 * 8_600, 3000 * 28_500, 1_530_000]);
  });

  it("une partie finie n'est plus à prendre, avant même que l'état soit relu", async () => {
    const site = await openSite();
    const seen: boolean[] = [];
    site.subscribeParts(() => {
      const { status, at, fresh } = site.partStates().catalog;
      if (status === "idle" && fresh > 0) seen.push(at > 0);
    });
    await site.download("catalog");
    expect(seen.length).toBeGreaterThan(0);
    expect(seen).not.toContain(false);
  });

  it("un produit change : la partie le dit, et lui seul est repris", async () => {
    await (await openSite()).download("catalog");
    browser.server.catalog = 11;
    browser.server.changes.products = [2];
    browser.server.changes.count = 1;
    browser.server.answers["/api/admin/products/2"] = { data: { deviceModel: null, name: "nouveau" } };
    const site = await openSite();
    await site.refreshParts("admin");
    expect(site.partStates().catalog).toMatchObject({ news: true, count: 1 });
    browser.server.asked.length = 0;
    await site.download("catalog");
    expect(browser.server.asked).toContain("/api/admin/products/2");
    expect(browser.server.asked).not.toContain("/api/admin/products/1");
    expect(site.partStates().catalog.news).toBe(false);
  });

  it("le site est mis à jour sans changer les données : une seule fiche est comparée", async () => {
    await (await openSite()).download("catalog");
    browser.server.asked.length = 0;
    const site = await openSite("site-2");
    await site.download("catalog");
    expect(browser.server.asked.filter((url) => /products\/\d/.test(url))).toEqual(["/api/admin/products/1"]);
  });

  it("le site est mis à jour et les fiches ont une information de plus : toutes sont reprises", async () => {
    await (await openSite()).download("catalog");
    browser.server.answers["/api/admin/products/1"] = { data: { deviceModel: null, image: PHOTO, plus: 1 } };
    browser.server.answers["/api/admin/products/2"] = { data: { deviceModel: null, plus: 1 } };
    browser.server.asked.length = 0;
    const site = await openSite("site-2");
    await site.download("catalog");
    expect(browser.server.asked).toContain("/api/admin/products/2");
    const kept = browser.stores.get("dropzone-catalog-v1")!.get("https://catalogue.local/admin/products/2")!;
    expect(await kept.clone().json()).toEqual({ data: { deviceModel: null, plus: 1 } });
  });

  it("une lecture manquée : la partie reste à télécharger", async () => {
    browser.server.answers["/api/admin/products/2"] = undefined;
    const real = fetch;
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => (url === "/api/admin/products/2" ? new Response("", { status: 500 }) : real(url, init)));
    const site = await openSite();
    await site.download("catalog");
    expect(site.partStates().catalog).toMatchObject({ status: "partial", failed: 1, at: 0 });
  });
});
