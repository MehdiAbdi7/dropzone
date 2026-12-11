import { describe, expect, it } from "vitest";
import { dayIsComplete, joinTrackNumber, splitTrackNumber } from "./trackNumber";

describe("le numéro de suivi en deux cases", () => {
  it("coupe un numéro collé, avec ou sans « R- », tiret ou espace", () => {
    expect(splitTrackNumber("061226-01")).toEqual({ day: "061226", rest: "01" });
    expect(splitTrackNumber("R-061226-01")).toEqual({ day: "061226", rest: "01" });
    expect(splitTrackNumber("r 061226 7")).toEqual({ day: "061226", rest: "7" });
  });

  it("un jour trop long déborde dans le numéro du jour, sans perdre ce qui y était", () => {
    expect(splitTrackNumber("06122601")).toEqual({ day: "061226", rest: "01" });
    expect(splitTrackNumber("0612267", "5")).toEqual({ day: "061226", rest: "75" });
  });

  it("ignore les lettres et s'arrête à 6 chiffres pour le jour, 4 pour le numéro du jour", () => {
    expect(splitTrackNumber("06a12-26")).toEqual({ day: "0612", rest: "26" });
    expect(splitTrackNumber("061226-123456")).toEqual({ day: "061226", rest: "1234" });
  });

  it("le tiret n'est écrit que s'il y a un numéro du jour ; un ancien « 1003 » passe tel quel", () => {
    expect(joinTrackNumber("061226", "01")).toBe("061226-01");
    expect(joinTrackNumber("061226", "")).toBe("061226");
    expect(joinTrackNumber("1003", "")).toBe("1003");
  });

  it("sait quand le jour est complet", () => {
    expect(dayIsComplete("061226")).toBe(true);
    expect(dayIsComplete("06122")).toBe(false);
  });
});
