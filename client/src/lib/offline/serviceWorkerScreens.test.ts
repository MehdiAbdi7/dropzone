import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

// Le service worker (public/sw.js) exécuté avec un faux navigateur : on lui envoie ses événements et on regarde ce qu'il
// garde.
const ORIGIN = "https://dropzone.local";

function loadWorker(fetch: (path: string) => Promise<Response> = async () => new Response("<html></html>")) {
  const listeners: Record<string, (event: unknown) => void> = {};
  const kept = new Map<string, Response>();
  const urlOf = (request: Request | string) => new URL(typeof request === "string" ? request : request.url, ORIGIN).href;
  const cache = {
    match: async (request: Request | string) => kept.get(urlOf(request))?.clone(),
    put: async (request: Request | string, response: Response) => void kept.set(urlOf(request), response),
  };
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, listener: (event: unknown) => void) => void (listeners[type] = listener),
    skipWaiting: () => {},
    clients: { claim: async () => {} },
  };
  const caches = { open: async () => cache, keys: async () => [], delete: async () => true };
  const FakeRequest = class {
    constructor(public url: string) {}
  };
  const source = readFileSync(new URL("../../../public/sw.js", import.meta.url), "utf8");
  new Function("self", "caches", "fetch", "Request", "Response", source)(self, caches, fetch, FakeRequest, Response);
  const send = async (type: string, event: object) => {
    let pending: Promise<unknown> = Promise.resolve();
    listeners[type]?.({ waitUntil: (one: Promise<unknown>) => (pending = one), respondWith: (one: Promise<unknown>) => (pending = one), ...event });
    await pending;
  };
  const screens = () => [...kept.keys()].map((url) => url.slice(ORIGIN.length)).filter((path) => path.includes("?__"));
  // La réponse que le service worker donne à une demande (undefined : laissée au navigateur). Sans attendre qu'elle arrive.
  const answer = (request: object) => {
    let reply: Promise<Response> | undefined;
    listeners.fetch?.({ waitUntil: () => {}, respondWith: (one: Promise<Response>) => (reply = one), request });
    return reply;
  };
  return { send, screens, answer };
}

describe("les écrans gardés pour le hors ligne", () => {
  it("sont refaits à la demande de la page, après qu'une déconnexion a vidé le cache", async () => {
    const worker = loadWorker();
    await worker.send("message", { data: { type: "keep-screens" } });
    expect(worker.screens()).toContain("/admin/reparations?__html");
    expect(worker.screens()).toContain("/hors-ligne?__html");
  });

  // Next taille sa réponse de navigation pour la page d'où l'on vient (et pour la fiche ouverte) : rejouée ailleurs, le
  // clic ne faisait rien. Laissée au réseau, elle échoue hors ligne et Next ouvre alors la page entière, elle gardée.
  it("laisse passer les navigations de Next, sans les garder ni les rejouer", async () => {
    const worker = loadWorker();
    await worker.send("message", { data: { type: "keep-screens" } });
    const before = worker.screens();
    const request = { method: "GET", mode: "cors", url: `${ORIGIN}/admin/reparations?reparation=2&_rsc=abc`, headers: new Headers({ RSC: "1" }) };
    // La réponse est celle du réseau, jamais la page entière gardée, et rien de plus n'est gardé.
    const reply = await worker.answer(request)!;
    expect(await reply.text()).toBe("<html></html>");
    expect(worker.screens()).toEqual(before);
  });

  it("garde les écrans demandés par « Télécharger le back-office » et répond combien ont échoué", async () => {
    const worker = loadWorker();
    const replies: unknown[] = [];
    const port = { postMessage: (message: unknown) => void replies.push(message) };
    await worker.send("message", { data: { type: "download-screens", screens: ["/admin/clients", "/admin/produits/7"] }, ports: [port] });
    expect(worker.screens()).toContain("/admin/clients?__html");
    expect(worker.screens()).toContain("/admin/produits/7?__html");
    expect(replies).toEqual([{ failed: 0 }]);
  });

  // Demandés un par un, des centaines de fiches prenaient plusieurs minutes (15/12).
  it("demande les écrans six à la fois, sans en oublier, et compte les manqués", async () => {
    let running = 0;
    let most = 0;
    const worker = loadWorker(async (path) => {
      if (!path.startsWith("/admin/produits/")) return new Response("<html></html>");
      most = Math.max(most, ++running);
      await new Promise((resolve) => setTimeout(resolve, 1));
      running--;
      return new Response("<html></html>", { status: path.endsWith("/3") ? 500 : 200 });
    });
    const screens = Array.from({ length: 15 }, (_one, index) => `/admin/produits/${index}`);
    const replies: unknown[] = [];
    const port = { postMessage: (message: unknown) => void replies.push(message) };
    await worker.send("message", { data: { type: "download-screens", screens }, ports: [port] });
    expect(most).toBe(6);
    expect(worker.screens().filter((screen) => screen.startsWith("/admin/produits/"))).toHaveLength(14);
    expect(replies).toEqual([{ failed: 1 }]);
  });

  it("garde aussi un autre écran du back-office dès qu'on l'ouvre", async () => {
    const worker = loadWorker();
    await worker.send("fetch", { request: { method: "GET", mode: "navigate", url: `${ORIGIN}/admin/historique`, headers: new Headers() } });
    expect(worker.screens()).toContain("/admin/historique?__html");
  });

  // Un réseau « connecté » où rien ne passe (15/12) : un clic ne faisait rien, la page gardée attendait sans fin.
  describe("sur un réseau qui ne répond pas", () => {
    afterEach(() => vi.useRealTimers());
    const rsc = { method: "GET", mode: "cors", url: `${ORIGIN}/admin/pieces?_rsc=abc`, headers: new Headers({ RSC: "1" }) };
    const page = { method: "GET", mode: "navigate", url: `${ORIGIN}/admin/pieces`, headers: new Headers() };

    async function mute() {
      let silent = false;
      const worker = loadWorker((_path) => (silent ? new Promise<Response>(() => {}) : Promise.resolve(new Response("<html>gardée</html>"))));
      await worker.send("message", { data: { type: "download-screens", screens: ["/admin/pieces"] }, ports: [{ postMessage: () => {} }] });
      silent = true;
      vi.useFakeTimers();
      return worker;
    }

    it("abandonne la demande de Next après 3 secondes, puis donne la page gardée", async () => {
      const worker = await mute();
      const next = worker.answer(rsc)!;
      await vi.advanceTimersByTimeAsync(3000);
      expect((await next).type).toBe("error");
      // Le réseau vient d'être trouvé muet : la page gardée est donnée tout de suite, sans réattendre.
      expect(await (await worker.answer(page)!).text()).toBe("<html>gardée</html>");
    });

    it("donne la page gardée après 3 secondes à la première navigation", async () => {
      const worker = await mute();
      const reply = worker.answer(page)!;
      await vi.advanceTimersByTimeAsync(3000);
      expect(await (await reply).text()).toBe("<html>gardée</html>");
    });

    it("sans page gardée, ne coupe pas la demande de Next", async () => {
      const worker = await mute();
      let done = false;
      worker.answer({ ...rsc, url: `${ORIGIN}/admin/jamais-vue?_rsc=abc` })?.then(() => (done = true));
      await vi.advanceTimersByTimeAsync(60_000);
      expect(done).toBe(false);
    });
  });

  it("ne prend pas un préchargement partiel de Next pour l'écran", async () => {
    const worker = loadWorker();
    const request = { method: "GET", mode: "cors", url: `${ORIGIN}/admin/reparations?_rsc=abc`, headers: new Headers({ RSC: "1", "Next-Router-Prefetch": "1" }) };
    await worker.send("fetch", { request });
    expect(worker.screens()).toEqual([]);
  });
});
