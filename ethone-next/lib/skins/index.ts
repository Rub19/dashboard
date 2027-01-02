import type { Settings } from "@/lib/settings";
import { HORIZON } from "./horizon";
import type { AppearancePreference, SkinDefinition, SkinMode } from "./types";

export type { AppearancePreference, SceneColors, SkinDefinition, SkinMode } from "./types";

export const SKINS: SkinDefinition[] = [HORIZON];
export const DEFAULT_SKIN_ID = HORIZON.id;
export const APPEARANCE_STORAGE_KEY = "ethone-appearance";

const DAY_STARTS_AT = 7;
const NIGHT_STARTS_AT = 19;

export function getSkin(id?: string | null): SkinDefinition {
  return SKINS.find((skin) => skin.id === id) ?? HORIZON;
}

export function isAppearancePreference(value: unknown): value is AppearancePreference {
  return value === "auto" || value === "day" || value === "night" || value === "dark";
}

export function resolveSkinMode(preference: AppearancePreference | undefined, now: Date): SkinMode {
  if (preference === "day" || preference === "night" || preference === "dark") return preference;
  const hour = now.getHours();
  return hour >= DAY_STARTS_AT && hour < NIGHT_STARTS_AT ? "day" : "night";
}

export function isBotSurface(pathname: string | null | undefined, hostname = ""): boolean {
  if (hostname === "discord.ethone.dev") return true;
  return /^\/(discord|bot|leaderboard)(\/|$)/.test(pathname ?? "");
}

export function skinnedSettings(settings: Settings, mode: SkinMode): Settings {
  const { theme } = getSkin(settings.skin).modes[mode];
  return {
    ...settings,
    theme: theme.id as Settings["theme"],
    customThemes: [theme],
    accentColor: "auto",
    fontFamily: "sans",
    themeFonts: {},
    darkMode: mode !== "day",
    glassLevel: settings.glassEnabled ? "high" : "off",
    interfaceBlurEnabled: settings.glassEnabled,
    radius: 16,
    radiusStyle: "rounded",
    iconRadius: "rounded",
    wallpaper: "none",
    backgroundEffect: "solid",
    aura: "classic",
    shadow: "none",
    uiGlow: false,
    cardTilt: false,
  };
}
