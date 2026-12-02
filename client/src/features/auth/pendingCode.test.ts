import { describe, expect, it } from "vitest";
import { cleanCode, createPendingStore, parsePending, secondsLeft } from "./pendingCode";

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
  const pending = { requestId: "abc", email: "a@b.dz", resendAt: 5 };

  it("relit une demande en attente", () => {
    expect(parsePending(JSON.stringify(pending))).toEqual(pending);
  });

  it.each([null, "", "pas du json", "null", "42", '{"email":"a@b.dz"}', '{"requestId":1,"email":"a","resendAt":2}'])(
    "ignore une valeur absente ou abîmée : %s",
    (raw) => {
      expect(parsePending(raw)).toBeNull();
    },
  );
});

// Sans navigateur, sessionStorage n'existe pas : c'est le cas d'un stockage refusé.
describe("createPendingStore sans stockage", () => {
  const pending = { requestId: "abc", email: "a@b.dz", resendAt: 5 };

  it("garde la demande en mémoire et prévient l'écran", () => {
    const store = createPendingStore("essai");
    let calls = 0;
    const stop = store.watch(() => calls++);
    store.save(pending);
    expect(parsePending(store.read())).toEqual(pending);
    store.save(null);
    expect(store.read()).toBeNull();
    stop();
    store.save(pending);
    expect(calls).toBe(2);
  });

  it("deux demandes ne se mélangent pas", () => {
    const first = createPendingStore("un");
    const second = createPendingStore("deux");
    first.save(pending);
    expect(second.read()).toBeNull();
  });
});
