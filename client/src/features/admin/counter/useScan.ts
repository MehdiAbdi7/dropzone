"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { NO_SCAN, scanKey } from "./scan";

// Écoute la douchette partout sur l'écran.
export function useScan(onScan: (codes: string[]) => void) {
  const scan = useRef(NO_SCAN);
  const scanned = useEffectEvent(onScan);
  useEffect(() => {
    function listen(event: KeyboardEvent) {
      const read = scanKey(scan.current, event.key, event.code, event.timeStamp);
      scan.current = read.scan;
      if (!read.codes) return;
      // Sinon « Entrée » activerait le bouton resté sélectionné.
      event.preventDefault();
      scanned(read.codes);
    }
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);
}
