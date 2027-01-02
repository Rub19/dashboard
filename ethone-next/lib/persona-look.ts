import { isAppearancePreference, type AppearancePreference } from "@/lib/skins";
import { resolveLegacyTheme, THEME_DEFINITIONS } from "@/lib/theme-engine";

export function personaLook(data: { appearance?: unknown; theme?: unknown }): AppearancePreference {
  if (isAppearancePreference(data.appearance)) return data.appearance;
  if (typeof data.theme !== "string") return "auto";
  return THEME_DEFINITIONS[resolveLegacyTheme(data.theme)]?.colorScheme === "light" ? "day" : "dark";
}
