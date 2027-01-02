"use client";

import { useMemo, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import type { Settings } from "@/lib/settings";
import { isBotSurface, resolveSkinMode, skinnedSettings, type SkinMode } from "@/lib/skins";

const CLOCK_MS = 60_000;

function subscribeToClock(notify: () => void) {
  const timer = window.setInterval(notify, CLOCK_MS);
  document.addEventListener("visibilitychange", notify);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", notify);
  };
}

const noSubscription = () => () => {};

export type VisualSettings = {
  visual: Settings;
  mode: SkinMode;
  skinned: boolean;
};

export function useVisualSettings(settings: Settings): VisualSettings {
  const pathname = usePathname();
  const hostname = useSyncExternalStore(noSubscription, () => window.location.hostname, () => "");
  const mode = useSyncExternalStore<SkinMode>(
    subscribeToClock,
    () => resolveSkinMode(settings.appearance, new Date()),
    () => "night"
  );
  const skinned = !isBotSurface(pathname, hostname);

  return useMemo(
    () => ({ visual: skinned ? skinnedSettings(settings, mode) : settings, mode, skinned }),
    [settings, mode, skinned]
  );
}
