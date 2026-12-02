// La logique de l'écran du code (02/12), sans React.

export const CODE_LENGTH = 6;

// On colle souvent « 123 456 » ou toute la phrase de l'email : seuls les chiffres comptent.
export function cleanCode(text: string): string {
  return text.replace(/\D/g, "").slice(0, CODE_LENGTH);
}

// Combien de secondes avant de pouvoir redemander un code. `until` et `now` en millisecondes.
export function secondsLeft(until: number, now: number): number {
  return Math.max(0, Math.ceil((until - now) / 1000));
}

// Le moment à partir duquel on peut redemander un code.
export function resendTime(resendIn: number): number {
  return Date.now() + resendIn * 1000;
}

// L'inscription en attente de son code. Jamais le mot de passe ni le code.
export type PendingSignup = { registrationId: string; email: string; resendAt: number };

export function parsePending(raw: string | null): PendingSignup | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<PendingSignup> | null;
    return typeof value?.registrationId === "string" && typeof value.email === "string" && typeof value.resendAt === "number"
      ? { registrationId: value.registrationId, email: value.email, resendAt: value.resendAt }
      : null;
  } catch {
    return null;
  }
}

// Gardée dans sessionStorage : recharger la page (ou revenir de sa boîte mail sur téléphone, quand le navigateur a
// déchargé l'onglet) ramène à l'écran du code. La copie en mémoire sert quand le navigateur refuse le stockage.
const KEY = "dropzone-signup";
let memory: string | null | undefined;
const listeners = new Set<() => void>();

export function readPendingRaw(): string | null {
  if (memory !== undefined) return memory;
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function savePending(pending: PendingSignup | null) {
  memory = pending ? JSON.stringify(pending) : null;
  try {
    if (memory) sessionStorage.setItem(KEY, memory);
    else sessionStorage.removeItem(KEY);
  } catch {
    // La copie en mémoire suffit pour la page ouverte.
  }
  listeners.forEach((listener) => listener());
}

// Après le bon code : effacée sans prévenir l'écran, qui reste en place jusqu'au changement de page.
export function forgetPending() {
  memory = undefined;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Rien à effacer si le stockage est refusé.
  }
}

export function watchPending(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
