import { describe, expect, it } from "vitest";
import { WARM_IDLE } from "@/lib/offline/catalog";
import { DOWNLOAD_IDLE } from "@/lib/offline/downloadAll";
import { downloadLine } from "./downloadLine";

const line = (over: Partial<Parameters<typeof downloadLine>[0]> = {}) =>
  downloadLine({ state: DOWNLOAD_IDLE, warm: WARM_IDLE, at: 0, bytes: 0, online: true, ...over });

describe("la ligne sous « Télécharger le back-office »", () => {
  it("jamais fait", () => {
    expect(line()).toBe("Pas encore téléchargé sur cet appareil.");
  });
  it("fait : la date, l'heure et la place prise", () => {
    expect(line({ at: Date.parse("2026-12-10T13:05:00+01:00"), bytes: 12_340_000 })).toMatch(/^Téléchargé le 10\/12 à \d\d:05, 12,3 Mo\.$/);
  });
  it("en cours : l'étape et son avancement", () => {
    const state = { ...DOWNLOAD_IDLE, status: "running" as const };
    expect(line({ state, warm: { ...WARM_IDLE, status: "running", done: 3, total: 20 } })).toBe("Catalogue et photos… 3 sur 20");
    expect(line({ state: { ...state, step: "écrans", done: 10, total: 80 } })).toBe("Écrans… 10 sur 80");
  });
  it("incomplet, sans réseau, ou sans service worker", () => {
    expect(line({ state: { ...DOWNLOAD_IDLE, status: "partial", failed: 2 } })).toBe("Incomplet : 2 éléments manqués. Réessayez avec du réseau.");
    expect(line({ state: { ...DOWNLOAD_IDLE, status: "unavailable" } })).toBe("Disponible seulement sur la version en ligne du site.");
    expect(line({ online: false })).toBe("Hors ligne. Pas encore téléchargé sur cet appareil.");
  });
});
