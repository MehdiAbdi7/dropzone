import { describe, expect, it } from "vitest";
import { fc27, findGpu, gameLines, taskLines } from "./usageData";

describe("ce qu'un PC donne dans un usage", () => {
  it("reconnaît la carte comme elle est écrite sur le PC, avec sa mémoire", () => {
    expect(findGpu("NVIDIA GeForce RTX 3050 Ti")?.card.name).toBe("RTX 3050 Ti");
    expect(findGpu("RTX 3050 6 Go")?.vram).toBe(6);
    expect(findGpu("RTX 3050")?.vram).toBe(4);
    expect(findGpu("RTX 4060 8 Go")?.card.name).toBe("RTX 4060");
    expect(findGpu("RTX 3080 8 Go")?.vram).toBe(8);
    for (const written of ["Iris Xe", "Radeon 660M", "Radeon 780M", "Arc 130V", "T1200 4 Go", "Quadro T1000 4 Go", "RTX PRO 2000 Blackwell 8 Go", "UHD 620", "Intel Graphics"]) {
      expect(findGpu(written), written).not.toBeNull();
    }
    expect(findGpu("Carte inconnue")).toBeNull();
  });

  it("dit pour quelle résolution la carte est faite", () => {
    const card = gameLines("RTX 4050 6 Go")!;
    expect([card.fhd.verdict, card.qhd.verdict, card.uhd.verdict]).toEqual(["good", "fair", "bad"]);
    expect(gameLines("Iris Xe")?.fhd.verdict).toBe("bad");
    expect(gameLines("Quadro T1000 4 Go")).toBeNull();
  });

  it("juge FC 27 d'après la configuration d'EA", () => {
    const says = (written: string) => fc27(findGpu(written)!)?.says;
    expect(says("RTX 4070 8 Go")).toBe("2K (1440p), réglages élevés");
    expect(says("RTX 4050 6 Go")).toBe("Full HD, réglages moyens");
    expect(says("RTX 4090")).toBe("4K, réglages ultra");
    expect(says("Iris Xe")).toBeNull();
  });

  it("note les tâches selon la gamme", () => {
    expect(taskLines("Développement", "entree").map((line) => line.level)).toEqual([3, 1, 0, 0]);
    expect(taskLines("Développement", null)).toEqual([]);
    expect(taskLines("Musique", "haut")).toEqual([]);
  });
});
