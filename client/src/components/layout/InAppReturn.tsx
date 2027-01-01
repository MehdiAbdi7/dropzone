"use client";

import { useEffect } from "react";
import { topSpace } from "@/lib/falseTop";
import { isMetaInApp, refreshTopInset } from "@/lib/inAppReturn";

// La page ne bouge plus depuis ce temps : elle est arrêtée.
const STILL_MS = 160;

// Rend le haut des pages accessible dans Instagram ou Facebook, au retour dans l'appli (lib/inAppReturn.ts) et après une actualisation
// (lib/falseTop.ts). Ne dessine rien.
export default function InAppReturn() {
  useEffect(() => {
    if (!isMetaInApp(navigator.userAgent)) return;
    const stop = new AbortController();
    const listen = { signal: stop.signal, passive: true };

    document.addEventListener(
      "visibilitychange",
      () => {
        const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
        if (meta && document.visibilityState === "visible") refreshTopInset(meta);
      },
      listen,
    );

    let space = 0;
    let finger = 0;
    let pulledDown = false;
    let lifted = false;
    let lowest = 0;
    let timer = 0;
    const settle = () => {
      if (!lifted) return;
      lifted = false;
      const next = topSpace({ pulledDown, lowest, rest: window.scrollY, space });
      if (next === space) return;
      space = next;
      document.body.style.paddingTop = space ? `${space}px` : "";
    };
    const wait = () => {
      clearTimeout(timer);
      timer = window.setTimeout(settle, STILL_MS);
    };
    document.addEventListener(
      "touchstart",
      (event) => {
        finger = event.touches[0].clientY;
        lifted = false;
        pulledDown = false;
      },
      listen,
    );
    document.addEventListener(
      "touchmove",
      (event) => {
        const y = event.touches[0].clientY;
        if (y !== finger) pulledDown = y > finger;
        finger = y;
      },
      listen,
    );
    document.addEventListener(
      "touchend",
      (event) => {
        if (event.touches.length > 0) return;
        lifted = true;
        lowest = window.scrollY;
        wait();
      },
      listen,
    );
    document.addEventListener(
      "scroll",
      () => {
        if (!lifted) return;
        lowest = Math.min(lowest, window.scrollY);
        wait();
      },
      listen,
    );
    return () => {
      stop.abort();
      clearTimeout(timer);
    };
  }, []);
  return null;
}
