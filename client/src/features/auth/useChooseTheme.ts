"use client";

import { switchTheme, type Theme } from "@/lib/theme";
import { hasAccountHere } from "./accountMemory";
import { useUpdateMeMutation } from "./authApi";

// Choisir un thème : tout de suite à l'écran, et sur le compte si quelqu'un est connecté.
export function useChooseTheme() {
  const [updateMe, state] = useUpdateMeMutation();
  function choose(theme: Theme) {
    switchTheme(theme);
    // Un échec n'est pas grave : le choix reste sur ce navigateur.
    if (hasAccountHere()) void updateMe({ theme });
  }
  return [choose, state] as const;
}
