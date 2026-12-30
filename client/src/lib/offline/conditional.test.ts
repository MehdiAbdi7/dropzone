import { describe, expect, it } from "vitest";
import { askIfChanged } from "./conditional";

const kept = () => new Response('{"a":1}', { headers: { ETag: 'W/"1"' } });

describe("askIfChanged", () => {
  it("annonce la version gardée, et rend la copie quand le serveur répond « pas changé »", async () => {
    let sent: string | null = null;
    const result = await askIfChanged("/api/x", kept(), async (_url, init) => {
      sent = new Headers(init.headers).get("If-None-Match");
      // Sans cela, le navigateur ajoute « no-cache » et le serveur renvoie tout.
      expect(new Headers(init.headers).get("Cache-Control")).toBe("max-age=0");
      return new Response(null, { status: 304 });
    });
    expect(sent).toBe('W/"1"');
    expect(result.unchanged).toBe(true);
    expect(await result.response.json()).toEqual({ a: 1 });
  });

  it("rend la nouvelle réponse quand elle a changé", async () => {
    const result = await askIfChanged("/api/x", kept(), async () => new Response('{"a":2}'));
    expect(result.unchanged).toBe(false);
    expect(await result.response.json()).toEqual({ a: 2 });
  });

  it("sans copie, demande normalement", async () => {
    let sent: string | null = "?";
    await askIfChanged("/api/x", undefined, async (_url, init) => {
      sent = new Headers(init.headers).get("If-None-Match");
      return new Response("{}");
    });
    expect(sent).toBeNull();
  });
});
