import { describe, expect, it } from "vitest";
import { PARTS_IDLE, type PartState } from "@/lib/offline/downloadAll";
import type { Part } from "@/lib/offline/versions";
import { partLabel, partLine, percentOf } from "./partLine";

const line = (part: Part, over: Partial<PartState> = {}) => partLine(part, { ...PARTS_IDLE[part], ...over });
const AT = Date.parse("2026-12-30T13:05:00+01:00");

describe("chaque ligne de « Télécharger le back-office »", () => {
  it("jamais téléchargé", () => {
    expect(line("catalog")).toBe("Pas encore téléchargé");
    expect(line("photos", { news: true, count: 1600 })).toMatch(/^1.600 photos, environ 40 Mo$/);
  });
  it("en cours : les Mo reçus et le total estimé", () => {
    const state = { status: "running" as const, done: 50, total: 200, bytes: 3_000_000 };
    expect(line("catalog", state)).toBe("3 Mo sur environ 12 Mo");
    expect(percentOf({ ...PARTS_IDLE.catalog, ...state })).toBe(25);
    expect(line("catalog", { status: "running" })).toBe("Préparation…");
  });
  it("déjà téléchargé : seul le nouveau est compté", () => {
    expect(line("catalog", { status: "running", at: AT, done: 50, total: 200, bytes: 3_000_000, fresh: 240_000 })).toBe("0,2 Mo de nouveau, 50 sur 200 vérifiés");
  });
  it("dit ce qui a changé", () => {
    expect(line("catalog", { at: AT, news: true, count: 3 })).toBe("3 produits ont changé");
    expect(line("catalog", { at: AT, news: true })).toBe("Du nouveau à télécharger");
    expect(line("photos", { at: AT, news: true, count: 1 })).toBe("1 nouvelle photo, environ 0,1 Mo");
    expect(line("pages", { at: AT, news: true })).toBe("Le site a été mis à jour");
  });
  it("à jour, incomplet, ou en développement", () => {
    expect(line("data", { at: AT, size: 12_340_000 })).toMatch(/^À jour, 12,3 Mo, le 30\/12 à \d\d:05$/);
    expect(line("data", { status: "partial", failed: 2 })).toBe("Incomplet : 2 éléments manqués. Réessayez avec du réseau.");
    expect(line("photos", { status: "partial", failed: 50, reason: "code 429" })).toBe("Il manque 50 photos (code 429). Réessayez dans un moment.");
    expect(line("pages", { status: "unavailable" })).toBe("Disponible seulement sur la version en ligne du site.");
  });
  it("le nom suit ce que le rôle voit", () => {
    expect(partLabel("orders", "store_manager")).toBe("Caisse et ventes du jour");
    expect(partLabel("data", "technician")).toBe("Reprises");
  });
});
