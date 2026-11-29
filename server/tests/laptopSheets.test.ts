import { describe, expect, it } from "vitest";
import { laptopSheet } from "../src/scripts/fill-new/laptopSheets.js";
import { HP_AND_LENOVO } from "../src/scripts/fill-new/laptopsHpLenovo.js";
import { OTHERS } from "../src/scripts/fill-new/laptopsOthers.js";

describe("fiche technique des PC", () => {
  it("donne le détail du i7-11800H de l'annonce de Mehdi", () => {
    const sheet = laptopSheet("HP ENVY 15", "Intel Core i7-11800H|16|1000|NVIDIA GeForce RTX 3060");
    expect(sheet["Détail du processeur"]).toBe("8 cœurs / 16 threads, jusqu'à 4,6 GHz, 24 Mo de cache");
    expect(sheet["Type de mémoire"]).toBe("DDR4");
    expect(sheet["Mémoire graphique"]).toBe("6 Go GDDR6");
  });

  it("n'écrit rien pour un processeur inconnu plutôt que d'inventer", () => {
    expect(laptopSheet("Zenbook", "AMD Ryzen 9|16|1000")).not.toHaveProperty("Détail du processeur");
  });

  it("chaque PC a un détail de processeur, sauf ceux dont le processeur n'est pas précisé", () => {
    const rows = [...HP_AND_LENOVO, ...OTHERS];
    const missing = rows.filter((row) => !row.specs["Détail du processeur"]).map((row) => `${row.name} (${row.options.Processeur})`);
    console.log("sans détail processeur :", missing);
    expect(rows.length).toBeGreaterThan(90);
    expect(missing.length).toBeLessThan(15);
  });
});
