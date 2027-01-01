import { describe, expect, it } from "vitest";
import { completeSheet } from "./completeSheet.js";

const laptop = (specs: Record<string, string>, ...cpus: string[]) => ({
  kind: "laptop" as const, model: "Victus 15", specs, variants: cpus.map((Processeur, id) => ({ id, stock: 1, options: { Processeur } })),
});
const phone = (model: string, ...options: Record<string, string>[]) => ({
  kind: "phone" as const, model, specs: {}, variants: options.map((one, id) => ({ id, stock: 1, options: one })),
});

describe("completeSheet", () => {
  it("ajoute ce qui manque, précise la RAM et garde le reste", () => {
    const { specs, added } = completeSheet(laptop({ Poids: "2,3 kg", "Type de mémoire": "DDR5" }), { Poids: "2 kg", "Type de mémoire": "DDR5 5600 MHz", Webcam: "HD" });
    expect(specs).toEqual({ Poids: "2,3 kg", "Type de mémoire": "DDR5 5600 MHz", Webcam: "HD" });
    expect(added).toEqual(["Webcam"]);
  });

  it("décrit le processeur de l'appareil en vente, pas celui d'une autre version", () => {
    const { specs } = completeSheet(laptop({ "Détail du processeur": "8 cœurs" }, "Intel Core i5-14500HX"));
    expect(specs["Détail du processeur"]).toBe("14 cœurs (6P + 8E) / 20 threads, jusqu'à 4,9 GHz, 24 Mo de cache");
  });

  it("ne dit que ce que deux processeurs ont en commun", () => {
    const { specs } = completeSheet(laptop({}, "Intel Core i5-1335U", "Intel Core i5-1345U"));
    expect(specs["Détail du processeur"]).toBe("10 cœurs (2P + 8E) / 12 threads, 12 Mo de cache");
  });

  it("met la RAM du modèle, selon le stockage, et corrige une valeur fausse", () => {
    const { ram } = completeSheet(phone("Galaxy S22 Ultra", { Stockage: "128 Go", RAM: "12 Go" }, { Stockage: "256 Go" }, { Stockage: "512 Go", RAM: "12 Go" }));
    expect(ram.map(({ id, options, from }) => [id, options.RAM, from])).toEqual([[0, "8 Go", "12 Go"], [1, "12 Go", null]]);
  });

  it("n'invente pas la RAM d'un Galaxy S23 Ultra 256 Go : 8 ou 12 Go selon le pays", () => {
    expect(completeSheet(phone("Galaxy S23 Ultra", { Stockage: "256 Go" })).ram).toEqual([]);
  });
});
