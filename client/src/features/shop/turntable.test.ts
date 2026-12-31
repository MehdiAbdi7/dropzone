import { describe, expect, it } from "vitest";
import { glide, handMove, pose, reachOf, sideOfDrag, turnsOf } from "./turntable";

const stand = { radius: 60, depth: 10 };

describe("pose", () => {
  it("pose l'appareil au milieu du socle quand le manège ne tourne pas", () => {
    expect(pose(0, stand)).toEqual({ transform: "translate(0px, 0px) scale(1)", opacity: 1 });
  });

  it("l'emmène au bord du cercle, vers le fond, plus petit et effacé", () => {
    const [x, y, scale] = numbers(pose(1, stand).transform);
    expect(x).toBeGreaterThan(40);
    expect(y).toBeLessThan(0);
    expect(scale).toBeLessThan(0.8);
    expect(pose(1, stand).opacity).toBe(0);
  });

  it("tourne pareil des deux côtés", () => {
    const [right, left] = [numbers(pose(0.6, stand).transform), numbers(pose(-0.6, stand).transform)];
    expect(left).toEqual([-right[0], right[1], right[2]]);
  });

  it("montre les deux couleurs entières à mi-chemin", () => {
    expect(pose(-0.5, stand).opacity).toBeGreaterThan(0.8);
    expect(pose(0.5, stand).opacity).toBeGreaterThan(0.8);
  });
});

describe("reachOf", () => {
  it("garde l'appareil sous le pouce au départ", () => {
    const thumb = 4;
    const [x] = numbers(pose(thumb / reachOf(stand), stand).transform);
    expect(x).toBeCloseTo(thumb, 0);
  });
});

describe("handMove", () => {
  it("attend une main qui part de travers, au lieu d'abandonner son geste", () => {
    // Un arrondi : d'abord vers le bas, puis sur le côté.
    const arc: [number, number][] = [[-3, 2], [-3, 7], [-20, 12], [-50, 14]];
    expect(arc.map(([across, down]) => handMove(across, down, true))).toEqual(["rest", "moves", "turns", "turns"]);
    expect(arc.map(([across, down]) => handMove(across, down, false))).toEqual(["rest", "moves", "turns", "turns"]);
  });

  it("garde un pouce qui part en arrondi (31/12, Galaxy S22 Ultra)", () => {
    expect(handMove(10, 15, false)).toBe("turns");
    expect(handMove(10, 20, false)).toBe("moves");
  });

  it("laisse défiler la page sous le doigt, jamais sous la souris", () => {
    expect(handMove(12, 40, false)).toBe("moves");
    expect(handMove(12, 40, true)).toBe("turns");
  });
});

describe("sideOfDrag", () => {
  it("découvre la puce de droite quand le pouce va à gauche, celle de gauche quand il va à droite", () => {
    expect([sideOfDrag(-30), sideOfDrag(30)]).toEqual([1, -1]);
  });
});

describe("turnsOf", () => {
  it("fait entrer une couleur du côté où elle est dans les puces, et partir l'appareil de l'autre", () => {
    expect(turnsOf(0.25, 1)).toEqual([-0.25, 0.75]);
    expect(turnsOf(0.25, -1)).toEqual([0.25, -0.75]);
  });

  it("garde l'appareil avec le pouce", () => {
    for (const across of [-30, 30]) expect(Math.sign(turnsOf(0.25, sideOfDrag(across))[0])).toBe(Math.sign(across));
  });
});

describe("glide", () => {
  it("part d'où le pouce l'a laissé et finit où il faut", () => {
    const steps = glide([0.4, 1], stand);
    expect(steps[0]).toEqual(pose(0.4, stand));
    expect(steps.at(-1)).toEqual(pose(1, stand));
  });

  it("passe par chaque arrêt : un aller et son retour", () => {
    const steps = glide([0, 0.2, 0], stand);
    expect(steps[(steps.length - 1) / 2]).toEqual(pose(0.2, stand));
    expect(steps.at(-1)).toEqual(steps[0]);
  });
});

const numbers = (transform: string) => (transform.match(/-?[\d.]+/g) ?? []).map(Number);
