// La logique des écrans « entrez le code reçu par email » (inscription et mot de passe oublié), sans React.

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

// Une demande en attente de son code. Jamais le mot de passe ni le code.
export type PendingCode = { requestId: string; email: string; resendAt: number };

export function parsePending(raw: string | null): PendingCode | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<PendingCode> | null;
    return typeof value?.requestId === "string" && typeof value.email === "string" && typeof value.resendAt === "number"
      ? { requestId: value.requestId, email: value.email, resendAt: value.resendAt }
      : null;
  } catch {
    return null;
  }
}

// Gardée dans sessionStorage : recharger la page (ou revenir de sa boîte mail sur téléphone, quand le navigateur a
// déchargé l'onglet) ramène à l'écran du code. La copie en mémoire sert quand le navigateur refuse le stockage.
export function createPendingStore(key: string) {
  let memory: string | null | undefined;
  const listeners = new Set<() => void>();
  const write = (raw: string | null) => {
    try {
      if (raw) sessionStorage.setItem(key, raw);
      else sessionStorage.removeItem(key);
    } catch {
      // La copie en mémoire suffit pour la page ouverte.
    }
  };

  return {
    read(): string | null {
      if (memory !== undefined) return memory;
      try {
        return sessionStorage.getItem(key);
      } catch {
        return null;
      }
    },
    save(pending: PendingCode | null) {
      memory = pending ? JSON.stringify(pending) : null;
      write(memory);
      listeners.forEach((listener) => listener());
    },
    // Après le bon code : effacée sans prévenir l'écran, qui reste en place jusqu'au changement de page.
    forget() {
      memory = undefined;
      write(null);
    },
    watch(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export const signupStore = createPendingStore("dropzone-signup");
export const resetStore = createPendingStore("dropzone-reset");
