import { describe, expect, it } from "vitest";
import { posterSpecs } from "../src/modules/series/series.service.js";

// L'affiche d'un modèle de PC (06/12) : ce que tout PC du modèle a de base, jamais le processeur, la carte graphique, la RAM
// ni le stockage, qui sont propres à chaque variante.
const laptop = {
  Écran: '15,6" FHD',
  Processeur: "Intel Core i5-1235U",
  "Carte graphique": "RTX 3050",
  RAM: "16 Go",
  Stockage: "512 Go",
  Ports: "2 USB-C, HDMI",
  Autonomie: "8 h",
  Poids: "1,8 kg",
};

describe("posterSpecs", () => {
  it("un PC : ni processeur, ni carte graphique, ni RAM, ni stockage", () => {
    const keys = posterSpecs(laptop, 6, "laptop").map(([key]) => key);
    expect(keys).toEqual(["Écran", "Autonomie", "Ports", "Poids"]);
  });

  it("un téléphone garde ses lignes comme avant", () => {
    const keys = posterSpecs(laptop, 4, "phone").map(([key]) => key);
    expect(keys).toEqual(["Écran", "Processeur", "Carte graphique", "Autonomie"]);
  });
});
