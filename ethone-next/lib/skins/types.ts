import type { ThemeDefinition } from "@/lib/theme-tokens";

export type SkinMode = "day" | "night" | "dark";
export type AppearancePreference = "auto" | SkinMode;

export type SceneColors = {
  sky: [offset: number, color: string][];
  orb: string;
  halo: string;
  haloOpacity: number;
  layers: [top: string, bottom: string][];
};

export type SkinDefinition = {
  id: string;
  label: string;
  tagline: string;
  modes: Record<SkinMode, { theme: ThemeDefinition; scene: SceneColors }>;
};
