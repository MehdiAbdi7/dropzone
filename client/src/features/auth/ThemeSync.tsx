"use client";

import { useEffect, useSyncExternalStore } from "react";
import { applyTheme } from "@/lib/theme";
import { forgetAccount, hasAccountHere, rememberAccount } from "./accountMemory";
import { authApi, useMeQuery } from "./authApi";

// Reprend le thème du compte sur un navigateur resté connecté (il a pu changer sur un autre appareil). Rien à l'écran.
export default function ThemeSync() {
  // Faux côté serveur ; côté navigateur, le repère posé à la connexion.
  const known = useSyncExternalStore(() => () => {}, hasAccountHere, () => false);
  const { error } = useMeQuery(undefined, { skip: !known });
  // Le profil lu par n'importe quelle page (Mon compte, back-office) sert aussi.
  const { data: me } = authApi.endpoints.me.useQueryState(undefined);
  const theme = me?.theme;
  const signedIn = me !== undefined;
  const expired = (error as { status?: unknown } | undefined)?.status === 401;

  useEffect(() => {
    if (expired) forgetAccount();
    else if (signedIn) rememberAccount({});
  }, [expired, signedIn]);

  useEffect(() => {
    if (theme && !expired) applyTheme(theme);
  }, [theme, expired]);

  return null;
}
