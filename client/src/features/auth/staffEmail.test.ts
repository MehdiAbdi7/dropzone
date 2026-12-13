import { afterEach, describe, expect, it, vi } from "vitest";
import { forgetAccount, readStaffEmail, rememberAccount } from "./accountMemory";

// Le PC du magasin (13/12) : au matin, l'email du compte de travail est déjà là, jamais le mot de passe.
describe("l'email du compte de travail", () => {
  function fakeStorage() {
    const kept = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
      removeItem: (key: string) => void kept.delete(key),
    });
    return kept;
  }
  afterEach(() => vi.unstubAllGlobals());

  it("reste après la déconnexion, et lui seul", () => {
    const kept = fakeStorage();
    rememberAccount({ role: "store_manager", email: "magasin@dropzone.dz" });
    forgetAccount();
    expect(readStaffEmail()).toBe("magasin@dropzone.dz");
    expect([...kept.values()]).toEqual(["magasin@dropzone.dz"]);
  });

  it.each(["customer", "admin"] as const)("n'est jamais gardé pour un compte %s", (role) => {
    fakeStorage();
    rememberAccount({ role, email: "personne@test.dz" });
    expect(readStaffEmail()).toBe("");
  });
});
