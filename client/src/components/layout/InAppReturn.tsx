"use client";

import { useEffect } from "react";
import { isMetaInApp, refreshTopInset } from "@/lib/inAppReturn";

// Rend le haut des pages accessible au retour dans Instagram ou Facebook (lib/inAppReturn.ts). Ne dessine rien.
export default function InAppReturn() {
  useEffect(() => {
    if (!isMetaInApp(navigator.userAgent)) return;
    const onReturn = () => {
      const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
      if (meta && document.visibilityState === "visible") refreshTopInset(meta);
    };
    document.addEventListener("visibilitychange", onReturn);
    return () => document.removeEventListener("visibilitychange", onReturn);
  }, []);
  return null;
}
