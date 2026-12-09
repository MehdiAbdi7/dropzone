import { pbkdf2Sync, randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { afterWrongPin, blockedMinutes, matchesFingerprint, NO_ATTEMPTS, OFFLINE_TRIES } from "./offlinePin";

// La même empreinte que le serveur (costPin.service.ts) : « tours:sel:empreinte ».
function fingerprint(pin: string) {
  const salt = randomBytes(16);
  return `1000:${salt.toString("hex")}:${pbkdf2Sync(pin, salt, 1000, 32, "sha256").toString("hex")}`;
}

describe("matchesFingerprint", () => {
  it("reconnaît le bon code d'après l'empreinte du serveur, et refuse un autre", async () => {
    const kept = fingerprint("4821");
    await expect(matchesFingerprint("4821", kept)).resolves.toBe(true);
    await expect(matchesFingerprint("4822", kept)).resolves.toBe(false);
  });

  it("refuse une empreinte mal formée sans planter", async () => {
    for (const kept of ["", "abc", "1000:zz:00", "0:00:00"]) await expect(matchesFingerprint("4821", kept)).resolves.toBe(false);
  });
});

describe("la limite d'essais hors ligne", () => {
  const now = 1_000_000;

  it("bloque un quart d'heure après trop de codes faux, puis repart de zéro", () => {
    let attempts = NO_ATTEMPTS;
    for (let i = 1; i < OFFLINE_TRIES; i += 1) attempts = afterWrongPin(attempts, now);
    expect(blockedMinutes(attempts, now)).toBe(0);
    attempts = afterWrongPin(attempts, now);
    expect(blockedMinutes(attempts, now)).toBe(15);
    expect(blockedMinutes(attempts, now + 15 * 60_000)).toBe(0);
    expect(afterWrongPin(attempts, now + 16 * 60_000).wrong).toBe(1);
  });
});
