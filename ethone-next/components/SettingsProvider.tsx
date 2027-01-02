"use client";

import { effectiveFont } from "@/lib/fonts";
import { activityJournal } from "@/lib/activity-journal";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { deepEqual } from "@/lib/equal";
import { setTxLang } from "@/lib/tx";
import { useProfiles, type Profile } from "@/lib/hooks/useProfiles";
import { loadSettings, saveSettings, saveSettingsAsync, loadSettingsAsync, migrateSettings, cleanClientId, getWriteAt, setWriteAt, Settings, DEFAULTS, type ThemeMode } from "@/lib/settings";
import { applyPreset, type Preset } from "@/lib/preset-engine";
import { supabase } from "@/lib/supabase";
import { useVisualSettings } from "@/lib/hooks/useVisualSettings";
import { APPEARANCE_STORAGE_KEY, type SkinMode } from "@/lib/skins";
import { useSyncStore } from "@/lib/stores/sync";
import {
  THEME_DEFINITIONS,
  applyTheme,
  applyAccent,
  resolveAccent,
  resolveLegacyTheme,
  resolveTheme,
} from "@/lib/theme-engine";

/** Backwards-compatible theme color reference used by consumers. */
export const THEMES: Record<string, { background: string; foreground: string; accent: string }> = Object.fromEntries([
  ...Object.values(THEME_DEFINITIONS).map((def) => [
    def.id,
    {
      background: def.bgMain,
      foreground: def.textPrimary,
      accent: def.accentPrimary,
    },
  ]),
  ["auto", { background: "#0E1015", foreground: "#F3F4F6", accent: "#C1234F" }],
]);

const DENSITY_PRESETS = {
  spacious: { fontScale: 1.05, lineHeight: 1.65, cardPadding: 28, sectionGap: 30, controlHeight: 44, panelWidth: 400, iconSize: 21, rowHeight: 58, tableRowHeight: 52, widgetScale: 1.06, toolbarHeight: 58 },
  comfortable: { fontScale: 1, lineHeight: 1.55, cardPadding: 22, sectionGap: 24, controlHeight: 38, panelWidth: 360, iconSize: 20, rowHeight: 50, tableRowHeight: 46, widgetScale: 1, toolbarHeight: 52 },
  compact: { fontScale: 0.96, lineHeight: 1.48, cardPadding: 17, sectionGap: 18, controlHeight: 36, panelWidth: 340, iconSize: 18, rowHeight: 44, tableRowHeight: 40, widgetScale: 0.96, toolbarHeight: 48 },
  dense: { fontScale: 0.92, lineHeight: 1.4, cardPadding: 12, sectionGap: 12, controlHeight: 32, panelWidth: 300, iconSize: 16, rowHeight: 38, tableRowHeight: 34, widgetScale: 0.9, toolbarHeight: 42 },
  "ultra-compact": { fontScale: 0.92, lineHeight: 1.42, cardPadding: 13, sectionGap: 14, controlHeight: 34, panelWidth: 320, iconSize: 17, rowHeight: 40, tableRowHeight: 36, widgetScale: 0.92, toolbarHeight: 44 },
  ultra: { fontScale: 0.92, lineHeight: 1.42, cardPadding: 13, sectionGap: 14, controlHeight: 34, panelWidth: 320, iconSize: 17, rowHeight: 40, tableRowHeight: 36, widgetScale: 0.92, toolbarHeight: 44 },
  normal: { fontScale: 1, lineHeight: 1.55, cardPadding: 22, sectionGap: 24, controlHeight: 38, panelWidth: 360, iconSize: 20, rowHeight: 50, tableRowHeight: 46, widgetScale: 1, toolbarHeight: 52 },
  airy: { fontScale: 1.05, lineHeight: 1.65, cardPadding: 28, sectionGap: 30, controlHeight: 44, panelWidth: 400, iconSize: 21, rowHeight: 58, tableRowHeight: 52, widgetScale: 1.06, toolbarHeight: 58 },
  automatic: { fontScale: 1, lineHeight: 1.55, cardPadding: 22, sectionGap: 24, controlHeight: 38, panelWidth: 360, iconSize: 20, rowHeight: 50, tableRowHeight: 46, widgetScale: 1, toolbarHeight: 52 },
  custom: { fontScale: 1, lineHeight: 1.55, cardPadding: 22, sectionGap: 24, controlHeight: 38, panelWidth: 360, iconSize: 20, rowHeight: 50, tableRowHeight: 46, widgetScale: 1, toolbarHeight: 52 },
};

const UNIT: Record<string, string> = {
  fontScale: "",
  lineHeight: "",
  cardPadding: "px",
  sectionGap: "px",
  controlHeight: "px",
  panelWidth: "px",
  iconSize: "px",
  rowHeight: "px",
  tableRowHeight: "px",
  widgetScale: "",
  toolbarHeight: "px",
};

export const ACCENTS: Record<string, string> = {
  dyno: "#C1234F",
  violet: "#8b5cf6",
  blue: "#3b82f6",
  cyan: "#06b6d4",
  pink: "#ec4899",
  red: "#ef4444",
  orange: "#f97316",
  green: "#10b981",
  mint: "#34d399",
  sky: "#38bdf8",
  amber: "#f59e0b",
  rose: "#f43f5e",
  teal: "#14b8a6",
  coral: "#f97316",
};

const SettingsContext = createContext<{
  settings: Settings;
  visual: Settings;
  skinMode: SkinMode;
  update: (s: Partial<Settings>) => void;
  applyPreset: (preset: Preset | unknown) => { ok: true; preset: Preset } | { ok: false; error: string };
}>({ settings: DEFAULTS, visual: DEFAULTS, skinMode: "night", update: () => {}, applyPreset: () => ({ ok: false, error: "Provider non initialisé" }) });

export const useSettings = () => useContext(SettingsContext);

type ActiveProfileValue = {
  active: string;
  activeProfile: Profile | null;
  loaded: boolean;
  reload: () => Promise<void>;
};

const ActiveProfileContext = createContext<ActiveProfileValue>({
  active: "",
  activeProfile: null,
  loaded: false,
  reload: async () => {},
});

export const useActiveProfile = () => useContext(ActiveProfileContext);

export default function SettingsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { active, activeProfile, loaded, reload } = useProfiles();
  const [currentUserId, setCurrentUserId] = useState<string | undefined>(undefined);
  const [settings, setSettings] = useState<Settings>(() => loadSettings(undefined, undefined));
  const { visual, mode: skinMode, skinned } = useVisualSettings(settings);
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  // Dernier changement fait sur cet appareil et enregistrements en cours : un écho temps réel ou une lecture du compte
  // plus ancien ne doit jamais écraser ce que l'utilisateur vient de régler (le thème « revenait en arrière »).
  const lastLocalChangeRef = useRef(0);
  const inFlightRef = useRef(0);

  // Track authenticated user ID for multi-account isolation
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setCurrentUserId(data?.session?.user?.id);
    });
    const { data: authSub } = supabase.auth.onAuthStateChange((_event, session) => {
      const newUserId = session?.user?.id;
      setCurrentUserId(newUserId);
    });
    return () => {
      authSub?.subscription?.unsubscribe();
    };
  }, []);

  const activeContext = useMemo<ActiveProfileValue>(
    () => ({ active, activeProfile, loaded, reload }),
    [active, activeProfile, loaded, reload]
  );

  useEffect(() => {
    if (!loaded) return;

    const profileId = active || undefined;
    const defaultLocal = loadSettings(undefined, currentUserId);
    const profileLocal = loadSettings(profileId, currentUserId);
    const defaultWriteAt = getWriteAt(undefined, currentUserId);
    const profileWriteAt = getWriteAt(profileId, currentUserId);

    let local = profileLocal;
    let localWriteAt = profileWriteAt;

    const profileKeyEmpty = profileWriteAt === 0;
    const defaultHasData = defaultWriteAt > 0 || !deepEqual(defaultLocal, DEFAULTS);

    if (profileId) {
      if (profileKeyEmpty && defaultHasData) {
        // Migrate legacy/default-key settings into the active profile key.
        local = defaultLocal;
        localWriteAt = defaultWriteAt > 0 ? defaultWriteAt : Date.now();
        try {
          saveSettings(defaultLocal, profileId, currentUserId);
          setWriteAt(localWriteAt, profileId, currentUserId);
        } catch {}
      } else if (defaultWriteAt > profileWriteAt && !deepEqual(defaultLocal, DEFAULTS)) {
        // Default key has a more recent write, use it as the source of truth.
        local = defaultLocal;
        localWriteAt = defaultWriteAt;
      }
    } else {
      local = defaultLocal;
      localWriteAt = defaultWriteAt;
    }

    // If local settings exist but have no write timestamp (legacy/test contexts),
    // stamp them as "now" so they are not silently overwritten by an older remote state.
    if (localWriteAt === 0 && !deepEqual(local, DEFAULTS)) {
      localWriteAt = Date.now();
      try {
        setWriteAt(localWriteAt, profileId, currentUserId);
      } catch {}
    }

    setSettings(local);
    useSyncStore.getState().setStatus("user_settings", "syncing");
    const fetchStartedAt = Date.now();
    loadSettingsAsync(currentUserId)
      .then(({ settings: remote, updatedAt }) => {
        // Un réglage changé pendant la lecture gagne : il sera enregistré sur le compte juste après.
        if (lastLocalChangeRef.current >= fetchStartedAt) {
          useSyncStore.getState().setStatus("user_settings", "idle");
          return;
        }
        setSettings((prev) => {
          const remoteTs = updatedAt ? new Date(updatedAt).getTime() : 0;
          const hasRemote = remote && Object.keys(remote).length > 0;
          if (!hasRemote) return prev;
          const remoteIsNewerOrEqual = remoteTs >= localWriteAt;
          const next = remoteIsNewerOrEqual
            ? { ...DEFAULTS, ...local, ...remote }
            : { ...DEFAULTS, ...remote, ...local };
          if (!deepEqual(next, local)) {
            saveSettings(next, profileId, currentUserId);
            if (updatedAt) setWriteAt(remoteTs, profileId, currentUserId);
          }
          return deepEqual(next, prev) ? prev : next;
        });
        useSyncStore.getState().setStatus("user_settings", "idle");
      })
      .catch(() => {
        useSyncStore.getState().setStatus("user_settings", "error");
      });
  }, [loaded, active, currentUserId]);

  useEffect(() => {
    if (!currentUserId) return;

    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function subscribe() {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const userId = sessionData?.session?.user?.id;
        if (!userId) return;

        channel = supabase
          .channel(`user_settings_changes_${userId.slice(0, 8)}_${Date.now()}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "user_settings",
              filter: `user_id=eq.${userId}`,
            },
            (payload) => {
              if (payload.new && typeof payload.new === "object") {
                const row = payload.new as Record<string, unknown>;
                // Écho de nos propres enregistrements, ou version plus ancienne que le dernier changement local : ignoré.
                if (saveTimeoutRef.current || inFlightRef.current > 0) return;
                const rowTs = typeof row.updated_at === "string" ? Date.parse(row.updated_at) : 0;
                if (rowTs && rowTs <= lastLocalChangeRef.current) return;
                const partial = row.settings as Partial<Settings>;
                if (partial) {
                  setSettings((prev) => {
                    const next = { ...DEFAULTS, ...prev, ...migrateSettings(partial) };
                    saveSettings(next, active || undefined, currentUserId);
                    return deepEqual(next, prev) ? prev : next;
                  });
                }
              }
            }
          );
        // Un échec du canal temps réel (onglet en arrière-plan, websocket coupée, etc.) ne veut
        // PAS dire « hors ligne » : les réglages continuent d'être enregistrés par l'API REST.
        // Marquer "offline" ici affichait « Hors ligne » alors que tout fonctionnait, et ne se
        // corrigeait jamais. On efface donc l'état quand le canal se (re)connecte, et on ne le
        // positionne plus sur un simple échec temps réel.
        await channel.subscribe((status) => {
          if (status === "SUBSCRIBED") {
            useSyncStore.getState().setStatus("user_settings", "idle");
          }
        });
      } catch {
        // Table or realtime unavailable; local storage + REST remain the source of truth.
      }
    }

    subscribe().catch(() => {});
    return () => {
      try {
        channel?.unsubscribe();
      } catch {
        // Ignore cleanup errors for optional realtime channel.
      }
    };
    // currentUserId is included so an account switch on the same tab tears
    // down the previous user's channel and re-subscribes under the new
    // identity instead of silently continuing to listen with a stale userId
    // closure (see useItems.ts for the reference pattern). Same for `active`:
    // incoming settings are saved under the active profile, never a stale one.
  }, [loaded, currentUserId, active]);

  useEffect(() => {
    const root = document.documentElement;
    const settings = visual;
    if (skinned) {
      root.dataset.skin = settings.skin;
      root.dataset.appearance = skinMode;
    } else {
      delete root.dataset.skin;
      delete root.dataset.appearance;
    }
    const prev = previousEffectSettingsRef.current;
    const changed = prev && (prev.theme !== settings.theme || prev.accentColor !== settings.accentColor || prev.customAccent !== settings.customAccent || prev.densityMode !== settings.densityMode || prev.fontSize !== settings.fontSize || prev.radius !== settings.radius || prev.radiusStyle !== settings.radiusStyle || prev.iconRadius !== settings.iconRadius || prev.glassEnabled !== settings.glassEnabled || prev.fontFamily !== settings.fontFamily || prev.dockScale !== settings.dockScale || prev.dockElevation !== settings.dockElevation || prev.dockSize !== settings.dockSize || prev.dockAlign !== settings.dockAlign || prev.dockGlass !== settings.dockGlass || prev.layoutPreset !== settings.layoutPreset || prev.wallpaper !== settings.wallpaper || prev.aura !== settings.aura || prev.backgroundEffect !== settings.backgroundEffect || prev.backgroundSpeed !== settings.backgroundSpeed || prev.shadow !== settings.shadow);

    if (changed) {
      root.setAttribute("data-no-transitions", "true");
      // Filet de sécurité : si l'application du thème lève une exception, l'attribut ne doit jamais rester (il coupe TOUTES les animations, loaders compris).
      requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute("data-no-transitions")));
    }

    // Apply the premium theme engine directly to the root for zero-lag switching.
    applyTheme(settings.theme, {
      accent: settings.accentColor,
      customAccent: settings.customAccent,
      glassLevel: settings.glassLevel,
      performanceMode: settings.performanceMode,
      customThemes: settings.customThemes,
    });

    const resolved = resolveTheme(settings.theme);
    const skinTheme = skinned ? settings.customThemes[0] : undefined;
    const def = skinTheme ?? THEME_DEFINITIONS[resolved.theme] ?? THEME_DEFINITIONS.obsidian;
    const isDark = def.colorScheme !== "light";

    // Derive the legacy app tokens from the resolved premium theme.
    root.style.setProperty("--background", def.bgMain);
    root.style.setProperty("--foreground", def.textPrimary);
    root.style.setProperty("--surface", def.bgSurface);
    root.style.setProperty("--surface-raised", def.bgSurface);
    root.style.setProperty("--border", def.borderSubtle);
    root.style.setProperty("--muted", def.textMuted);

    const accent = resolveAccent(settings.theme, settings.accentColor, settings.customAccent, settings.customThemes);
    applyAccent(root, accent);

    const glowColor = settings.uiGlow ? `color-mix(in srgb, ${accent} 35%, transparent)` : "transparent";
    root.style.setProperty("--glow-color", glowColor);

    const densityValues = DENSITY_PRESETS[settings.densityMode as keyof typeof DENSITY_PRESETS] || DENSITY_PRESETS.comfortable;

    root.style.setProperty("--font-size", `${settings.fontSize}%`);
    root.style.setProperty("--card-radius", `${Math.min(settings.radius / 16, 1)}rem`);
    root.style.setProperty("--dock-radius", `${Math.min(settings.dockRadius / 16, 1)}rem`);

    const radiusStyleMultiplier =
      settings.radiusStyle === "sharp" ? 0.25 :
      settings.radiusStyle === "soft" ? 0.5 : 1;
    // Cap the panel radius at 12px (rounded-xl) so panels stay geometric and
    // controls (buttons, inputs) do not become pill-shaped. Large Bento cards
    // can still use the dedicated 16px card radius.
    const panelRadiusRem = Math.min((settings.radius / 16) * radiusStyleMultiplier, 0.75);
    root.style.setProperty("--panel-radius", `${panelRadiusRem}rem`);
    root.style.setProperty("--control-radius", `${panelRadiusRem}rem`);

    const panelBase = settings.glassEnabled ? "var(--surface-raised)" : "var(--surface-raised)";
    const panelOpacity = settings.glassEnabled ? "88%" : "100%";
    const panelBlur = settings.interfaceBlurEnabled ? "14px" : "0px";
    const panelBorderOpacity = settings.glassEnabled ? "65%" : "100%";
    root.style.setProperty("--panel-bg", `color-mix(in srgb, ${panelBase} ${panelOpacity}, transparent)`);
    root.style.setProperty("--panel-blur", panelBlur);
    root.style.setProperty("--panel-border", `color-mix(in srgb, var(--border) ${panelBorderOpacity}, transparent)`);
    root.style.setProperty("--panel-padding", `${densityValues.cardPadding || 16}px`);
    root.style.setProperty("--item-gap", `${densityValues.sectionGap || 16}px`);

    root.style.setProperty("--icon-radius", {
      square: "0px",
      rounded: "0.5rem",
      circle: "9999px",
      pill: "9999px",
    }[settings.iconRadius] || "0.5rem");
    root.style.setProperty("--glass", settings.glassEnabled ? "0.85" : "1");
    root.style.colorScheme = isDark ? "dark" : "light";
    root.dataset.glassEnabled = settings.glassEnabled ? "true" : "false";
    root.dataset.cardTilt = settings.cardTilt ? "on" : "off";
    root.dataset.theme = skinTheme?.id ?? resolved.theme;
    root.dataset.darkMode = settings.darkMode ? "true" : "false";
    root.dataset.density = settings.densityMode;
    root.dataset.densityMode = settings.densityMode;
    root.dataset.dataSpace = active || "personal";
    root.dataset.shadow = settings.shadow;
    root.dataset.background = settings.backgroundEffect;
    root.dataset.backgroundQuality = settings.backgroundQuality;
    root.dataset.wallpaper = settings.wallpaper;
    root.dataset.font = effectiveFont(settings);
    root.dataset.accent = settings.accentColor;
    root.dataset.layout = settings.layoutPreset;
    root.dataset.radiusStyle = settings.radiusStyle;
    root.dataset.iconRadius = settings.iconRadius;
    root.dataset.dockScale = settings.dockScale;
    root.dataset.dockAlign = settings.dockAlign;
    root.dataset.dockGlass = settings.dockGlass;
    root.dataset.dockAutoHide = settings.dockAutoHide ? "true" : "false";
    root.dataset.dockMagnify = settings.dockMagnify ? "true" : "false";
    root.dataset.aura = settings.aura;
    root.dataset.homeGrid = settings.homeGrid;
    root.dataset.homeHero = settings.homeHero;
    root.dataset.uiAnimations = settings.uiAnimations;
    root.dataset.uiGlow = settings.uiGlow ? "true" : "false";
    root.dataset.uiSoundFeedback = settings.uiSoundFeedback ? "true" : "false";
    root.dataset.spotlight = settings.spotlightEnabled ? "true" : "false";
    root.dataset.ambientEffects = settings.ambientEffectsEnabled ? "true" : "false";
    root.dataset.interfaceBlur = settings.interfaceBlurEnabled ? "true" : "false";
    root.dataset.zenMode = settings.zenMode ? "true" : "false";
    root.dataset.sessionMode = settings.sessionMode;
    root.style.fontSize = `${settings.fontSize}%`;
    root.style.setProperty("--aurora-speed", `${60 - settings.backgroundSpeed}s`);
    root.style.setProperty("--v8-breathe-duration", "0s");
    root.style.setProperty("--v8-ambient-transition", settings.uiAnimations === "snappy" ? "100ms" : settings.uiAnimations === "reduced" ? "1ms" : "150ms");
    root.style.setProperty("--v8-accent", accent);
    const dockElevation = settings.dockElevation ?? 60;
    const dockScaleFactor =
      (settings.dockSize ??
        (settings.dockScale === "compact"
          ? 85
          : settings.dockScale === "large"
          ? 115
          : 100)) / 100;
    root.style.setProperty("--dock-elevation", `${dockElevation}px`);
    root.style.setProperty("--dock-scale", `${dockScaleFactor}`);
    root.style.setProperty("--dock-popover-bottom", `${Math.round(dockElevation + 54 * dockScaleFactor)}px`);
    if (settings.reducedMotion || settings.uiAnimations === "reduced") {
      root.setAttribute("data-reduced-motion", "true");
    } else {
      root.removeAttribute("data-reduced-motion");
    }

    Object.entries(densityValues).forEach(([key, value]) => {
      root.style.setProperty(`--density-${key.replace(/([A-Z])/g, "-$1").toLowerCase()}`, `${value}${UNIT[key] || ""}`);
    });

    if (changed) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => root.removeAttribute("data-no-transitions"));
      });
    }

    previousEffectSettingsRef.current = settings;
  }, [visual, skinMode, skinned, active]);

  useEffect(() => {
    try {
      localStorage.setItem(APPEARANCE_STORAGE_KEY, `${settings.appearance}:${settings.skin}`);
    } catch {}
  }, [settings.appearance, settings.skin]);

  const update = useCallback(
    (partial: Partial<Settings>) => {
      const patch: Partial<Settings> = { ...partial };
      for (const key of Object.keys(patch)) {
        if (/ClientId$/.test(key)) (patch as Record<string, unknown>)[key] = cleanClientId((patch as Record<string, unknown>)[key]);
      }
      if (typeof partial.theme === "string" && partial.theme !== "auto") {
        patch.theme = resolveLegacyTheme(partial.theme) as ThemeMode;
      }
      const prev = settingsRef.current;
      const next = { ...prev, ...patch };
      if (deepEqual(next, prev)) {
        return;
      }

      // Snapshot the previous state so we can roll back if persistence fails.
      settingsRef.current = next;
      lastLocalChangeRef.current = Date.now();
      setSettings(next);

      // Journal : uniquement les changements faits par l'utilisateur. L'ancien suivi par effet notait aussi le
      // passage des réglages par défaut aux réglages enregistrés, soit un « Thème modifié » à chaque chargement.
      if (next.theme !== prev.theme || next.darkMode !== prev.darkMode) {
        activityJournal.capture("v8.theme.toggle", { ok: true, theme: next.theme, darkMode: next.darkMode });
      }
      if (next.accentColor !== prev.accentColor) {
        activityJournal.capture("v8.appearance.cycle", { ok: true, accentColor: next.accentColor });
      }

      try {
        saveSettings(next, active || undefined, currentUserId);
      } catch {
        // Local persistence failed; revert to the previous state immediately.
        settingsRef.current = prev;
        setSettings(prev);
        useSyncStore.getState().setStatus("user_settings", "error");
        return;
      }

      useSyncStore.getState().setStatus("user_settings", "syncing");

      // Debounce the Supabase round-trip so rapid changes (sliders, theme clicks)
      // don't hammer the API and keep the UI responsive. Always save the latest
      // ref in case multiple updates fire before the timeout.
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
      saveTimeoutRef.current = window.setTimeout(() => {
        saveTimeoutRef.current = null;
        inFlightRef.current += 1;
        saveSettingsAsync(settingsRef.current, active || undefined, currentUserId)
          .then(() => useSyncStore.getState().setStatus("user_settings", "idle"))
          .catch(() => {
            useSyncStore.getState().setStatus("user_settings", "error");
          })
          .finally(() => {
            // Laisse le temps à l'écho temps réel de notre propre enregistrement d'arriver avant de réécouter.
            window.setTimeout(() => {
              inFlightRef.current = Math.max(0, inFlightRef.current - 1);
            }, 1500);
          });
      }, 400);
    },
    [active, currentUserId]
  );

  const handleApplyPreset = useCallback(
    (preset: Preset | unknown) => applyPreset(preset, settings, update),
    [settings, update]
  );

  const settingsValue = useMemo(
    () => ({ settings, visual, skinMode, update, applyPreset: handleApplyPreset }),
    [settings, visual, skinMode, update, handleApplyPreset]
  );

  const saveTimeoutRef = useRef<number | null>(null);
  const previousEffectSettingsRef = useRef<Settings | null>(null);

  useEffect(() => () => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
  }, []);

  setTxLang(settings.language || "fr");

  return (
    <ActiveProfileContext.Provider value={activeContext}>
      <SettingsContext.Provider value={settingsValue}>
        {children}
      </SettingsContext.Provider>
    </ActiveProfileContext.Provider>
  );
}
