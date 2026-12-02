import { describe, expect, it } from "vitest";
import { cleanCode, parsePending, secondsLeft } from "./registration";

describe("cleanCode", () => {
  it("ne garde que les chiffres d'un code collé", () => {
    expect(cleanCode(" 123 456 ")).toBe("123456");
    expect(cleanCode("Code : 123-456.")).toBe("123456");
  });

  it("s'arrête à 6 chiffres", () => {
    expect(cleanCode("1234567890")).toBe("123456");
  });

  it("rend une chaîne vide sans chiffre", () => {
    expect(cleanCode("abc")).toBe("");
  });
});

describe("secondsLeft", () => {
  it("arrondit à la seconde du dessus et ne descend pas sous zéro", () => {
    expect(secondsLeft(60_000, 0)).toBe(60);
    expect(secondsLeft(60_000, 59_001)).toBe(1);
    expect(secondsLeft(60_000, 90_000)).toBe(0);
  });
});

describe("parsePending", () => {
  const pending = { registrationId: "abc", email: "a@b.dz", resendAt: 5 };

  it("relit une inscription en attente", () => {
    expect(parsePending(JSON.stringify(pending))).toEqual(pending);
  });

  it.each([null, "", "pas du json", "null", "42", '{"email":"a@b.dz"}', '{"registrationId":1,"email":"a","resendAt":2}'])(
    "ignore une valeur absente ou abîmée : %s",
    (raw) => {
      expect(parsePending(raw)).toBeNull();
    },
  );
});
