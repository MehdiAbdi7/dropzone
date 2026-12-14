import { describe, expect, it } from "vitest";
import { createSlowNetwork } from "./slowNetwork";

describe("un réseau qui ne répond pas", () => {
  it("après un délai dépassé, la copie est donnée tout de suite pendant 30 secondes", () => {
    let now = 1000;
    const network = createSlowNetwork(() => now);
    expect(network.isSlow()).toBe(false);
    network.note(true);
    expect(network.isSlow()).toBe(true);
    now += 29_999;
    expect(network.isSlow()).toBe(true);
    now += 1;
    expect(network.isSlow()).toBe(false);
  });

  it("une réponse arrivée à temps lève la lenteur", () => {
    const network = createSlowNetwork(() => 1000);
    network.note(true);
    network.note(false);
    expect(network.isSlow()).toBe(false);
  });
});
