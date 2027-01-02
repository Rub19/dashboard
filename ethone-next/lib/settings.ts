import type { FontFamilySetting, FontId } from "@/lib/fonts";
import type { AppearancePreference } from "@/lib/skins/types";
import { supabase } from "./supabase";
import {
  resolveLegacyTheme,
  PREMIUM_THEMES,
  PRESET_THEMES,
  type PremiumTheme,
  type ThemeDefinition,
  type AccentId,
} from "./theme-engine";

export type BrainPermissions = {
  notes: boolean;
  tasks: boolean;
  calendar: boolean;
  connections: boolean;
  gaming: boolean;
  activity: boolean;
  files: boolean;
  profile: boolean;
  settings: boolean;
  mail: boolean;
};

export type BrainMemoryCategories = {
  interface: boolean;
  habits: boolean;
  widgets: boolean;
  schedules: boolean;
  taskTypes: boolean;
  spaces: boolean;
  flows: boolean;
  goals: boolean;
};

export type ThemeMode = PremiumTheme | "auto" | string;
export type AccentColor = AccentId;

export type DensityMode =
  | "spacious"
  | "comfortable"
  | "compact"
  | "dense"
  | "ultra-compact"
  | "ultra"
  | "normal"
  | "airy"
  | "automatic"
  | "custom";

export type RadiusStyle = "rounded" | "soft" | "sharp";
export type IconRadius = "square" | "rounded" | "circle" | "pill";

export type DockScale = "compact" | "normal" | "large";
export type DockAlign = "center" | "stretch" | "left" | "right";
export type DockGlass = "vitrified" | "ultra-blur" | "sober";

export type UiAnimationStyle = "smooth" | "snappy" | "reduced";

export type SessionMode = "default" | "focus" | "intense" | "zen" | "night";

export type SoundPack =
  | "ethone"
  | "minimal"
  | "classic"
  | "apple-inspired"
  | "cyber-pulse"
  | "silent"
  | "none"
  | "mechanical"
  | "liquid";

export type SoundAmbient =
  | "none"
  | "rain"
  | "storm"
  | "forest"
  | "ocean"
  | "fireplace"
  | "cafe"
  | "wind"
  | "blizzard"
  | "night"
  | "train"
  | "city"
  | "library"
  | "space"
  | "nature"
  | "pink"
  | "brown"
  | "white"
  | "drone";

export type SoundVolumeCategory = "interface" | "notifications" | "brain" | "system";

export type Settings = {
  skin: string;
  appearance: AppearancePreference;
  darkMode: boolean;
  useMaterialYou: boolean;
  theme: ThemeMode;
  iconPack: "lucide" | "phosphor" | "tabler" | "heroicons" | "radix";
  densityMode: DensityMode;
  fontSize: number;
  fontFamily: FontFamilySetting;
  /** Police choisie par thème (bouton « Modifier » d'une carte de thème), utilisée quand fontFamily = "sans". */
  themeFonts: Partial<Record<string, FontId>>;
  density: number;
  densityCustom: {
    fontScale: number;
    lineHeight: number;
    cardPadding: number;
    sectionGap: number;
    controlHeight: number;
    iconSize: number;
    rowHeight: number;
    toolbarHeight: number;
  };
  radius: number;
  radiusStyle: RadiusStyle;
  iconRadius: IconRadius;
  aura: string;
  homeGrid: "2" | "3" | "4";
  homeHero: "hidden" | "compact" | "full";
  glassEnabled: boolean;
  cardTilt: boolean;
  dockVisible: boolean;
  dockItems: string[];
  dockItemsDefaultsVersion?: number;
  dockRadius: number;
  dockScale: DockScale;
  dockSize: number;
  dockElevation: number;
  dockAlign: DockAlign;
  dockGlass: DockGlass;
  dockAutoHide: boolean;
  dockMagnify: boolean;
  shadow: "none" | "sm" | "md" | "glow";
  backgroundEffect: "solid" | "gradient" | "mesh" | "aurora" | "nebula" | "noise";
  backgroundSpeed: number;
  wallpaper: "none" | "aurora" | "nebula" | "mesh" | "noise" | "grain" | "mineral";
  layoutPreset: "default" | "minimal" | "dock-only" | "sidebar-only";
  sidebarVisible: boolean;
  sidebarIcons: boolean;
  /** Icônes de la barre latérale en couleur (une teinte par application) plutôt que monochromes. */
  sidebarColoredIcons: boolean;
  sidebarItems: string[];
  masterVolume: boolean;
  soundEffects: boolean;
  soundPack: SoundPack;
  soundVolume: number;
  soundSpatial: boolean;
  soundVolumes: Record<SoundVolumeCategory, number>;
  ambientSound: SoundAmbient;
  mediaDucking: boolean;
  notificationDucking: boolean;
  notifications: boolean;
  mailNotifications: boolean;
  trackerNotifications: boolean;
  securityAlerts: boolean;
  pushNotifications: boolean;
  brainEnabled: boolean;
  brainPermissions: BrainPermissions;
  brainMemoryCategories: BrainMemoryCategories;
  liveOverlay: boolean;
  language: string;
  dynamicIslandVisible: boolean;
  islandShowSpotify: boolean;
  islandShowNotifications: boolean;
  islandShowUploads: boolean;
  dockPosition: string;
  wallpaperUrl: string | null;
  accentColor: AccentColor | "violet" | "mint" | "sky" | "amber" | "rose" | "teal" | "coral" | "custom" | string;
  customAccent: string;
  colorScheme: "dark" | "light" | "auto";
  glassLevel: "off" | "low" | "medium" | "high";
  customThemes: ThemeDefinition[];
  reducedMotion: boolean;
  haptics: boolean;
  lowData: boolean;
  performanceMode: "normal" | "low";
  backgroundQuality: "high" | "balanced" | "low" | "static";
  status: "online" | "busy" | "focus" | "away" | "invisible";
  presenceShowSignals?: boolean;
  sessionMode: SessionMode;
  uiAnimations: UiAnimationStyle;
  uiGlow: boolean;
  uiSoundFeedback: boolean;
  spotlightEnabled: boolean;
  ambientEffectsEnabled: boolean;
  interfaceBlurEnabled: boolean;
  dockFloatingSave: boolean;
  liveNowPlayingSource: "lanyard" | "lastfm" | "spotify";
  liveNowPlayingIdentity: string;
  liveLanyardUserId: string;
  discordMode: "lanyard" | "oauth2";
  liveSpotifyClientId: string;
  liveYoutubeClientId: string;
  liveRedditClientId: string;
  liveTrackerRiotName: string;
  liveTrackerRiotTag: string;
  liveTrackerApexPlatform: "origin" | "xbl" | "psn";
  liveTrackerApexIdentifier: string;
  calendarClientId: string;
  driveClientId: string;
  liveWeatherCity: string;
  homeHiddenLiveCards: string[];
  homeHiddenSections: string[];
  activityLiveLayout: string[];
  focusPreset: string;
  zenMode: boolean;
  liveSteamId: string;
  liveSteamAppId: string;
  liveRssUrl: string;
  liveBlueskyHandle: string;
  liveJellyfinUrl: string;
  liveEmbyUrl: string;
  liveLmStudioUrl: string;
  liveOllamaUrl: string;
  liveObsidianUrl: string;
  liveVscodeUrl: string;
  liveLastfmUsername: string;
  liveTwitchLogin: string;
  liveMinecraftUsername: string;
  commandHistory: string[];
  pinnedCommands: string[];
  focusTimerSound: boolean;
  billsCategories: string[];
};

/** Couleurs de statut fixes (définies dans globals.css) : elles ne dépendent pas de la couleur d'accent du thème. */
export const USER_STATUS_CONFIG: Record<
  Settings["status"],
  {
    labelKey: string;
    icon: string;
    dot: string;
    text: string;
    bg: string;
    ring: string;
    presence: "online" | "away" | "dnd" | "offline";
  }
> = {
  online: {
    labelKey: "statusOnline",
    icon: "circle",
    dot: "bg-[var(--status-online)]",
    text: "text-[var(--status-online)]",
    bg: "bg-[var(--status-online)]/10",
    ring: "ring-[var(--status-online)]/40",
    presence: "online",
  },
  focus: {
    labelKey: "statusFocus",
    icon: "target",
    dot: "bg-[var(--status-focus)]",
    text: "text-[var(--status-focus)]",
    bg: "bg-[var(--status-focus)]/10",
    ring: "ring-[var(--status-focus)]/40",
    presence: "online",
  },
  busy: {
    labelKey: "statusBusy",
    icon: "minus-circle",
    dot: "bg-[var(--status-busy)]",
    text: "text-[var(--status-busy)]",
    bg: "bg-[var(--status-busy)]/10",
    ring: "ring-[var(--status-busy)]/40",
    presence: "dnd",
  },
  away: {
    labelKey: "statusAway",
    icon: "clock",
    dot: "bg-[var(--status-away)]",
    text: "text-[var(--status-away)]",
    bg: "bg-[var(--status-away)]/10",
    ring: "ring-[var(--status-away)]/40",
    presence: "away",
  },
  invisible: {
    labelKey: "statusInvisible",
    icon: "eye-off",
    dot: "bg-[var(--status-invisible)]",
    text: "text-[var(--status-invisible)]",
    bg: "bg-[var(--status-invisible)]/10",
    ring: "ring-[var(--status-invisible)]/40",
    presence: "offline",
  },
};

export const DEFAULTS: Settings = {
  skin: "horizon",
  appearance: "auto",
  darkMode: true,
  useMaterialYou: false,
  theme: "dyno-rose",
  iconPack: "phosphor",
  densityMode: "comfortable",
  fontSize: 100,
  fontFamily: "sans",
  themeFonts: {},
  density: 50,
  densityCustom: {
    fontScale: 100,
    lineHeight: 150,
    cardPadding: 16,
    sectionGap: 16,
    controlHeight: 40,
    iconSize: 20,
    rowHeight: 48,
    toolbarHeight: 52,
  },
  radius: 16,
  radiusStyle: "rounded",
  iconRadius: "circle",
  aura: "classic",
  homeGrid: "4",
  homeHero: "full",
  glassEnabled: true,
  cardTilt: false,
  dockVisible: true,
  dockItems: ["home", "brain", "notes", "tasks", "calendar", "weather", "activity", "connections", "settings"],
  dockItemsDefaultsVersion: 1,
  dockRadius: 16,
  dockScale: "normal",
  dockSize: 100,
  dockElevation: 60,
  dockAlign: "center",
  dockGlass: "vitrified",
  dockAutoHide: false,
  dockMagnify: true,
  shadow: "glow",
  backgroundEffect: "gradient",
  backgroundSpeed: 50,
  wallpaper: "none",
  layoutPreset: "default",
  sidebarVisible: true,
  sidebarIcons: true,
  sidebarColoredIcons: false,
  sidebarItems: [
    "tracker", "notes", "tasks", "habits", "calendar", "files", "mail", "brain", "focus", "soundscape", "weather",
    "activity", "analytics", "interactions", "connections", "discord", "plugins",
    "games", "matches", "spaces", "flows", "team",
  ],
  masterVolume: true,
  soundEffects: true,
  soundPack: "ethone",
  soundVolume: 75,
  soundSpatial: false,
  soundVolumes: {
    notifications: 100,
    interface: 100,
    brain: 100,
    system: 100,
  },
  ambientSound: "none",
  mediaDucking: true,
  notificationDucking: true,
  notifications: true,
  mailNotifications: true,
  trackerNotifications: false,
  securityAlerts: true,
  pushNotifications: false,
  brainEnabled: true,
  brainPermissions: {
    notes: true,
    tasks: true,
    calendar: true,
    connections: true,
    gaming: true,
    activity: true,
    files: true,
    profile: true,
    settings: true,
    mail: true,
  },
  brainMemoryCategories: {
    interface: true,
    habits: true,
    widgets: true,
    schedules: true,
    taskTypes: true,
    spaces: true,
    flows: true,
    goals: true,
  },
  liveOverlay: true,
  language: "fr",
  dynamicIslandVisible: false,
  islandShowSpotify: true,
  islandShowNotifications: true,
  islandShowUploads: true,
  dockPosition: "bottom",
  wallpaperUrl: null,
  accentColor: "auto",
  customAccent: "#C1234F",
  colorScheme: "dark",
  glassLevel: "medium",
  customThemes: [],
  reducedMotion: false,
  haptics: true,
  lowData: false,
  performanceMode: "normal",
  backgroundQuality: "balanced",
  status: "online",
  presenceShowSignals: false,
  sessionMode: "default",
  uiAnimations: "smooth",
  uiGlow: true,
  uiSoundFeedback: true,
  spotlightEnabled: true,
  ambientEffectsEnabled: true,
  interfaceBlurEnabled: true,
  dockFloatingSave: true,
  liveNowPlayingSource: "lanyard",
  liveNowPlayingIdentity: "",
  liveLanyardUserId: "",
  discordMode: "lanyard",
  liveSpotifyClientId: "",
  liveYoutubeClientId: "",
  liveRedditClientId: "",
  liveTrackerRiotName: "",
  liveTrackerRiotTag: "",
  liveTrackerApexPlatform: "origin",
  liveTrackerApexIdentifier: "",
  calendarClientId: "",
  driveClientId: "",
  liveWeatherCity: "Paris",
  homeHiddenLiveCards: [],
  homeHiddenSections: [],
  activityLiveLayout: [],
  focusPreset: "pomodoro",
  zenMode: false,
  liveSteamId: "",
  liveSteamAppId: "",
  liveRssUrl: "",
  liveLastfmUsername: "",
  liveTwitchLogin: "",
  liveMinecraftUsername: "",
  liveBlueskyHandle: "",
  liveJellyfinUrl: "",
  liveEmbyUrl: "",
  liveLmStudioUrl: "",
  liveOllamaUrl: "",
  liveObsidianUrl: "",
  liveVscodeUrl: "",
  commandHistory: [],
  pinnedCommands: [],
  focusTimerSound: true,
  billsCategories: ["housing", "utilities", "transport", "health", "insurance", "subscriptions", "food", "education", "taxes", "other"],
};

const KEY = "ethone-settings-v1";
const WRITE_AT_KEY = "ethone-settings-write-at";

function writeAtKey(profileId?: string, userId?: string): string {
  if (userId) {
    return profileId ? `${WRITE_AT_KEY}:${userId}:${profileId}` : `${WRITE_AT_KEY}:${userId}`;
  }
  return profileId ? `${WRITE_AT_KEY}:${profileId}` : WRITE_AT_KEY;
}

export function getWriteAt(profileId?: string, userId?: string): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = localStorage.getItem(writeAtKey(profileId, userId));
    if (!raw) return 0;
    const n = parseInt(raw, 10);
    return Number.isNaN(n) ? 0 : n;
  } catch {
    return 0;
  }
}

export function setWriteAt(ts: number, profileId?: string, userId?: string) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(writeAtKey(profileId, userId), String(ts));
  } catch {}
}

const DOCK_GLASS_VALUES: DockGlass[] = ["vitrified", "ultra-blur", "sober"];
const DOCK_SCALE_VALUES: DockScale[] = ["compact", "normal", "large"];

const DOCK_GLASS_LEGACY: Record<string, DockGlass> = {
  default: "vitrified",
  ultra: "ultra-blur",
  opaque: "sober",
};

const SOUND_PACKS: SoundPack[] = [
  "ethone",
  "minimal",
  "classic",
  "apple-inspired",
  "cyber-pulse",
  "silent",
  "none",
];

const SOUND_PACK_LEGACY: Record<string, SoundPack> = {
  mechanical: "classic",
  liquid: "apple-inspired",
};

const SESSION_MODE_VALUES: SessionMode[] = ["default", "focus", "intense", "zen", "night"];

/**
 * Un identifiant client OAuth vide avait été enregistré sous la forme littérale `""` (deux guillemets) : truthy, donc
 * envoyé tel quel au Worker (400 « paramètre invalide » sur le quota Drive). On retire guillemets et espaces autour ;
 * un résultat vide redevient une vraie chaîne vide.
 */
export function cleanClientId(value: unknown): string {
  if (typeof value !== "string") return "";
  let v = value.trim();
  while (v.length >= 2 && ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))) {
    v = v.slice(1, -1).trim();
  }
  return v.replace(/^["']+|["']+$/g, "");
}

export function migrateSettings(raw: Partial<Settings>): Partial<Settings> {
  const next: Partial<Settings> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (value !== undefined) {
      (next as Record<string, unknown>)[key] = /ClientId$/.test(key) ? cleanClientId(value) : value;
    }
  }
  if (typeof raw.sessionMode === "string" && !SESSION_MODE_VALUES.includes(raw.sessionMode as SessionMode)) {
    next.sessionMode = "default";
  }
  if (typeof raw.dockGlass === "string" && !DOCK_GLASS_VALUES.includes(raw.dockGlass as DockGlass)) {
    next.dockGlass = DOCK_GLASS_LEGACY[raw.dockGlass] ?? "vitrified";
  }
  if (typeof raw.dockScale === "string" && !DOCK_SCALE_VALUES.includes(raw.dockScale as DockScale)) {
    next.dockScale = "normal";
  }
  if (typeof raw.dockElevation === "number" && Number.isFinite(raw.dockElevation)) {
    next.dockElevation = Math.max(36, Math.min(160, Math.round(raw.dockElevation)));
  } else if (raw.dockElevation === undefined) {
    next.dockElevation = DEFAULTS.dockElevation;
  }
  if (typeof raw.dockSize === "number" && Number.isFinite(raw.dockSize)) {
    next.dockSize = Math.max(70, Math.min(140, Math.round(raw.dockSize)));
  } else if (raw.dockSize === undefined) {
    next.dockSize = DEFAULTS.dockSize;
  }
  if (Array.isArray(raw.dockItems)) {
    next.dockItems = raw.dockItems;
    next.dockItemsDefaultsVersion = 1;
  } else {
    next.dockItems = DEFAULTS.dockItems;
    next.dockItemsDefaultsVersion = 1;
  }
  if (typeof raw.soundPack === "string" && !SOUND_PACKS.includes(raw.soundPack as SoundPack)) {
    next.soundPack = SOUND_PACK_LEGACY[raw.soundPack] ?? "ethone";
  }
  if (raw.accentColor === "dyno") {
    next.accentColor = "auto";
  } else if (raw.accentColor === "custom" && typeof raw.customAccent === "string") {
    const themeAccent = PRESET_THEMES[resolveLegacyTheme(String(raw.theme ?? "dyno-rose")) as keyof typeof PRESET_THEMES]?.accentPrimary;
    if (themeAccent && themeAccent.toLowerCase() === raw.customAccent.toLowerCase()) next.accentColor = "auto";
  }
  if (raw.soundPack === "none") {
    next.soundPack = "silent";
  }
  if (typeof raw.theme === "string" && raw.theme !== "auto" && !PREMIUM_THEMES.includes(raw.theme as PremiumTheme)) {
    next.theme = resolveLegacyTheme(raw.theme);
  }
  if (raw.soundVolumes && typeof raw.soundVolumes === "object") {
    const old = raw.soundVolumes as Record<string, number>;
    next.soundVolumes = {
      interface: old.interface ?? DEFAULTS.soundVolumes.interface,
      notifications: old.notifications ?? DEFAULTS.soundVolumes.notifications,
      brain: old.brain ?? DEFAULTS.soundVolumes.brain,
      system: old.system ?? DEFAULTS.soundVolumes.system,
    };
  }
  return next;
}

export function localSettingsKey(profileId?: string, userId?: string): string {
  if (userId) {
    return profileId ? `${KEY}:${userId}:${profileId}` : `${KEY}:${userId}`;
  }
  return profileId ? `${KEY}:${profileId}` : KEY;
}

export function loadSettings(profileId?: string, userId?: string): Settings {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    const candidateKeys = [
      profileId && userId ? localSettingsKey(profileId, userId) : null,
      userId ? localSettingsKey(undefined, userId) : null,
      profileId ? localSettingsKey(profileId, undefined) : null,
      KEY,
      "ethone_settings_v8",
      "dashboard_settings",
    ].filter(Boolean) as string[];

    for (const k of candidateKeys) {
      const raw = localStorage.getItem(k);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object") {
            const migrated = migrateSettings(parsed);
            return { ...DEFAULTS, ...migrated };
          }
        } catch {}
      }
    }
    return DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

export function saveSettings(settings: Settings, profileId?: string, userId?: string) {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(settings);
  const primaryKey = localSettingsKey(profileId, userId);
  try {
    localStorage.setItem(primaryKey, serialized);
    localStorage.setItem(KEY, serialized);
    localStorage.setItem("ethone_settings_v8", serialized);
    if (profileId) localStorage.setItem(localSettingsKey(profileId, undefined), serialized);
    if (userId) localStorage.setItem(localSettingsKey(undefined, userId), serialized);
  } catch {}
  setWriteAt(Date.now(), profileId, userId);
}

export type RemoteSettings = { settings: Partial<Settings>; updatedAt?: string };

export async function loadSettingsAsync(userIdOverride?: string): Promise<RemoteSettings> {
  try {
    let userId = userIdOverride;
    if (!userId) {
      const { data: sessionData } = await supabase.auth.getSession();
      userId = sessionData?.session?.user?.id;
    }
    if (!userId) return { settings: migrateSettings({}) };

    const { data, error } = await supabase
      .from("user_settings")
      .select("settings, updated_at")
      .eq("user_id", userId)
      .single();

    if (error || !data) return { settings: migrateSettings({}) };
    const remote = (data.settings || {}) as Partial<Settings>;
    return { settings: migrateSettings(remote), updatedAt: data.updated_at };
  } catch {
    return { settings: migrateSettings({}) };
  }
}

export async function saveSettingsAsync(settings: Settings, profileId?: string, userIdOverride?: string): Promise<void> {
  let userId = userIdOverride;
  if (!userId) {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      userId = sessionData?.session?.user?.id;
    } catch {}
  }

  saveSettings(settings, profileId, userId);
  try {
    if (!userId) return;

    const payload = {
      user_id: userId,
      settings,
      theme: settings.theme,
      language: settings.language,
      dynamic_island_visible: settings.dynamicIslandVisible ?? false,
      dock_position: settings.dockPosition ?? "bottom",
      wallpaper_url: settings.wallpaperUrl ?? null,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("user_settings")
      .upsert(payload, { onConflict: "user_id" })
      .select("updated_at")
      .maybeSingle();

    if (error) throw error;
    if (data?.updated_at) {
      const ts = new Date(data.updated_at).getTime();
      setWriteAt(ts, profileId, userId);
      setWriteAt(ts, undefined, userId);
      setWriteAt(ts, profileId, undefined);
    }
  } catch (err) {
    throw err;
  }
}
