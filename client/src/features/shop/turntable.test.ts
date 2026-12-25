import { describe, expect, it } from "vitest";
import { glide, pose, reachOf, sideOfDrag } from "./turntable";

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

describe("sideOfDrag", () => {
  it("avance dans les couleurs quand le pouce tourne vers la droite, comme la flèche", () => {
    expect([sideOfDrag(30), sideOfDrag(-30)]).toEqual([1, -1]);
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
