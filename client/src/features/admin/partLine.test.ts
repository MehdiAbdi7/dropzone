import { describe, expect, it } from "vitest";
import { PARTS_IDLE, type PartState } from "@/lib/offline/downloadAll";
import type { Part } from "@/lib/offline/versions";
import { partLabel, partLine, percentOf } from "./partLine";

const line = (part: Part, over: Partial<PartState> = {}) => partLine(part, { ...PARTS_IDLE[part], ...over });
const AT = Date.parse("2026-12-30T13:05:00+01:00");

describe("chaque ligne de « Télécharger le back-office »", () => {
  it("jamais téléchargé : le poids total est annoncé d'avance", () => {
    expect(line("catalog", { expected: 4_500_000 })).toBe("Pas encore téléchargé, environ 4,5 Mo");
    expect(line("photos", { news: true, count: 1657, expected: 47_200_000 })).toMatch(/^1.657 photos, environ 47,2 Mo$/);
    expect(line("catalog", {})).toBe("Pas encore téléchargé");
    expect(line("photos", { status: "waiting", expected: 47_200_000 })).toBe("En attente, environ 47,2 Mo");
  });
  it("en cours : les Mo reçus sur le total, et la barre du même calcul", () => {
    const state = { status: "running" as const, done: 5, total: 200, bytes: 3_000_000, expected: 12_000_000 };
    expect(line("catalog", state)).toBe("3 Mo sur 12 Mo");
    expect(percentOf("catalog", { ...PARTS_IDLE.catalog, ...state })).toBe(25);
    expect(line("catalog", { status: "running", expected: 12_000_000 })).toBe("0 Mo sur 12 Mo");
  });
  it("un peu plus lourd que prévu : le total ne bouge pas, la barre attend la fin", () => {
    const state = { status: "running" as const, bytes: 13_000_000, expected: 12_000_000 };
    expect(line("catalog", state)).toBe("12 Mo sur 12 Mo");
    expect(percentOf("catalog", { ...PARTS_IDLE.catalog, ...state })).toBe(99);
  });
  it("déjà téléchargé : ce qui est nouveau, et ce qui est vérifié", () => {
    expect(line("catalog", { status: "running", at: AT, bytes: 3_000_000, fresh: 240_000, expected: 12_000_000 })).toBe("0,2 Mo de nouveau, 3 Mo sur 12 Mo vérifiés");
    const pages = { status: "running" as const, at: AT, done: 11, total: 22, bytes: 9_000_000, fresh: 1_200_000, expected: 4_400_000 };
    expect(line("pages", pages)).toBe("1,2 Mo de nouveau, 11 pages sur 22");
    expect(percentOf("pages", { ...PARTS_IDLE.pages, ...pages })).toBe(50);
  });
  it("dit ce qui a changé", () => {
    expect(line("catalog", { at: AT, news: true, count: 3 })).toBe("3 produits ont changé");
    expect(line("catalog", { at: AT, news: true })).toBe("Du nouveau à télécharger");
    expect(line("photos", { at: AT, news: true, count: 1, expected: 28_500 })).toBe("1 nouvelle photo, environ 0,1 Mo");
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
