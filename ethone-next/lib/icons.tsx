"use client";

import { memo, useEffect, useSyncExternalStore } from "react";
import { Icon as IconifyIcon, type IconProps, type IconifyJSON } from "@iconify/react";
import { getLucideIcon, type LucideIcon as LucideIconType } from "@/lib/lucide-icons";
import { addCollection } from "@iconify/react";
import { icons as lucide } from "@iconify-json/lucide";
import { useSettings } from "@/components/SettingsProvider";

// `lucide` is kept eager: it's the universal safety-net fallback used
// throughout this file whenever a name is missing from another pack, so it
// must always be synchronously available. The other five packs are
// ~200KB-4.6MB of icon JSON each and, at any given moment, only the ONE pack
// a user actually has selected (settings.iconPack) is ever rendered from —
// loading all six unconditionally shipped ~12MB of unused icon data on every
// route. They're now fetched as separate lazy chunks, one at a time, only
// for the pack currently in use.
addCollection(lucide as unknown as IconifyJSON);

export type IconPack = "lucide" | "phosphor" | "tabler" | "heroicons" | "radix" | "brand";

const PREFIXES: Record<IconPack, string> = {
  lucide: "lucide",
  phosphor: "ph",
  tabler: "tabler",
  heroicons: "heroicons",
  radix: "radix-icons",
  brand: "simple-icons",
};

const LAZY_LOADERS: Partial<Record<IconPack, () => Promise<{ icons: unknown }>>> = {
  phosphor: () => import("@iconify-json/ph"),
  tabler: () => import("@iconify-json/tabler"),
  heroicons: () => import("@iconify-json/heroicons"),
  radix: () => import("@iconify-json/radix-icons"),
  brand: () => import("@iconify-json/simple-icons"),
};

function existingNames(lib: IconifyJSON) {
  return new Set([...Object.keys(lib.icons || {}), ...Object.keys(lib.aliases || {})]);
}

const EXISTS: Record<IconPack, Set<string>> = {
  lucide: existingNames(lucide as unknown as IconifyJSON),
  phosphor: new Set(),
  tabler: new Set(),
  heroicons: new Set(),
  radix: new Set(),
  brand: new Set(),
};

const loadedPacks = new Set<IconPack>(["lucide"]);
const loadingPromises = new Map<IconPack, Promise<void>>();
const subscribers = new Set<() => void>();

function notifySubscribers() {
  for (const sub of subscribers) sub();
}

function ensurePackLoaded(pack: IconPack) {
  if (pack === "lucide" || loadedPacks.has(pack) || loadingPromises.has(pack)) return;
  const loader = LAZY_LOADERS[pack];
  if (!loader) return;
  const promise = loader()
    .then(({ icons: data }) => {
      const lib = data as unknown as IconifyJSON;
      addCollection(lib);
      EXISTS[pack] = existingNames(lib);
      loadedPacks.add(pack);
      notifySubscribers();
    })
    .catch(() => {
      // Leave the pack unloaded — iconExists()/useIconName() already fall
      // back to lucide-prefixed icon ids when a pack has nothing registered
      // yet, so a failed fetch degrades to lucide-styled icons instead of
      // rendering something broken.
    })
    .finally(() => {
      loadingPromises.delete(pack);
    });
  loadingPromises.set(pack, promise);
}

function subscribe(callback: () => void) {
  subscribers.add(callback);
  return () => subscribers.delete(callback);
}

function usePackLoaded(pack: IconPack) {
  return useSyncExternalStore(
    subscribe,
    () => loadedPacks.has(pack),
    () => pack === "lucide"
  );
}

function iconExists(pack: IconPack, name: string) {
  return EXISTS[pack].has(name);
}

const MAP: Record<string, Partial<Record<IconPack, string>>> = {
  home: { lucide: "home", phosphor: "house", tabler: "home", heroicons: "home-outline", radix: "home" },
  notes: { lucide: "notebook-pen", phosphor: "notebook", tabler: "notebook", heroicons: "book-open", radix: "file-text" },
  tasks: { lucide: "circle-check", phosphor: "check-circle", tabler: "circle-check", heroicons: "check-circle", radix: "check" },
  calendar: { lucide: "calendar-days", phosphor: "calendar", tabler: "calendar", heroicons: "calendar-days", radix: "calendar" },
  files: { lucide: "folder", phosphor: "folder", tabler: "folder", heroicons: "folder", radix: "file" },
  bills: { lucide: "receipt", phosphor: "receipt", tabler: "receipt", heroicons: "receipt-percent", radix: "file-text" },
  activity: { lucide: "activity", phosphor: "activity", tabler: "activity", heroicons: "chart-bar", radix: "dashboard" },
  analytics: { lucide: "line-chart", phosphor: "chart-line", tabler: "chart-line", heroicons: "chart-bar-square", radix: "bar-chart" },
  "scan-search": { lucide: "scan-search", phosphor: "magnifying-glass", tabler: "scan-search", heroicons: "magnifying-glass", radix: "magnifying-glass" },
  "shield-check": { lucide: "shield-check", phosphor: "shield-check", tabler: "shield-check", heroicons: "shield-check", radix: "shield" },
  history: { lucide: "history", phosphor: "clock-counter-clockwise", tabler: "history", heroicons: "clock", radix: "counter-clockwise" },
  sunset: { lucide: "sunset", phosphor: "sun-horizon", tabler: "sunset", heroicons: "sun", radix: "sun" },
  interactions: { lucide: "flame", phosphor: "fire", tabler: "flame", heroicons: "fire", radix: "lightning-bolt" },
  connections: { lucide: "plug", phosphor: "plugs", tabler: "plug", heroicons: "link", radix: "link-2" },
  plugins: { lucide: "blocks", phosphor: "package", tabler: "blocks", heroicons: "cube", radix: "cube" },
  spaces: { lucide: "layout-grid", phosphor: "squares-four", tabler: "layout-grid", heroicons: "squares-2x2", radix: "grid" },
  flows: { lucide: "workflow", phosphor: "tree-structure", tabler: "arrow-fork", heroicons: "arrow-path", radix: "mixer-horizontal" },
  brain: { lucide: "brain", phosphor: "brain", tabler: "brain", heroicons: "bolt", radix: "rocket" },
  focus: { lucide: "timer", phosphor: "timer", tabler: "clock", heroicons: "clock", radix: "stopwatch" },
  team: { lucide: "users", phosphor: "users", tabler: "users", heroicons: "users", radix: "person" },
  mail: { lucide: "mail", phosphor: "envelope", tabler: "mail", heroicons: "envelope", radix: "envelope-closed" },
  settings: { lucide: "settings", phosphor: "gear", tabler: "settings", heroicons: "cog-6-tooth", radix: "gear" },
  system: { lucide: "monitor", phosphor: "monitor", tabler: "device-analytics", heroicons: "computer-desktop", radix: "dashboard" },
  menu: { lucide: "menu", phosphor: "list", tabler: "menu-2", heroicons: "bars-3", radix: "hamburger-menu" },
  user: { lucide: "user", phosphor: "user", tabler: "user", heroicons: "user", radix: "person" },
  search: { lucide: "search", phosphor: "magnifying-glass", tabler: "search", heroicons: "magnifying-glass", radix: "magnifying-glass" },
  "magnifying-glass": { lucide: "search", phosphor: "magnifying-glass", tabler: "search", heroicons: "magnifying-glass", radix: "magnifying-glass" },
  command: { lucide: "command", phosphor: "command", tabler: "command", heroicons: "command-line", radix: "magic-wand" },
  logout: { lucide: "log-out", phosphor: "sign-out", tabler: "logout", heroicons: "arrow-right-on-rectangle", radix: "exit" },
  "sign-out": { lucide: "log-out", phosphor: "sign-out", tabler: "logout", heroicons: "arrow-right-on-rectangle", radix: "exit" },
  "log-out": { lucide: "log-out", phosphor: "sign-out", tabler: "logout", heroicons: "arrow-right-on-rectangle", radix: "exit" },
  sparkles: { lucide: "sparkles", phosphor: "sparkle", tabler: "sparkles", heroicons: "sparkles", radix: "magic-wand" },
  chevronDown: { lucide: "chevron-down", phosphor: "caret-down", tabler: "chevron-down", heroicons: "chevron-down", radix: "chevron-down" },
  chevronUp: { lucide: "chevron-up", phosphor: "caret-up", tabler: "chevron-up", heroicons: "chevron-up", radix: "chevron-up" },
  close: { lucide: "x", phosphor: "x", tabler: "x", heroicons: "x-mark", radix: "cross-1" },
  maximize: { lucide: "maximize-2", phosphor: "arrows-out", tabler: "maximize", heroicons: "arrows-pointing-out", radix: "zoom-in" },
  minimize: { lucide: "minimize-2", phosphor: "arrows-in", tabler: "minimize", heroicons: "arrows-pointing-in", radix: "zoom-out" },
  music: { lucide: "music", phosphor: "music-notes", tabler: "music", heroicons: "musical-note", radix: "track-next" },
  discord: { lucide: "message-square", phosphor: "chat-teardrop-text", tabler: "message", heroicons: "chat-bubble-left", radix: "chat-bubble" },
  code: { lucide: "code-2", phosphor: "code", tabler: "code", heroicons: "code-bracket", radix: "code" },
  play: { lucide: "play", phosphor: "play", tabler: "player-play", heroicons: "play", radix: "play" },
  pause: { lucide: "pause", phosphor: "pause", tabler: "player-pause", heroicons: "pause", radix: "pause" },
  skipBack: { lucide: "skip-back", phosphor: "skip-back", tabler: "player-skip-back", heroicons: "backward", radix: "track-previous" },
  skipForward: { lucide: "skip-forward", phosphor: "skip-forward", tabler: "player-skip-forward", heroicons: "forward", radix: "track-next" },
  heart: { lucide: "heart", phosphor: "heart", tabler: "heart", heroicons: "heart", radix: "heart" },
  heartOff: { lucide: "heart-off", phosphor: "heart-break", tabler: "heart-off", heroicons: "heart", radix: "heart" },
  grip: { lucide: "grip-horizontal", phosphor: "dots-nine", tabler: "grip-horizontal", heroicons: "bars-4", radix: "drag-handle-dots-2" },
  radio: { lucide: "radio", phosphor: "radio", tabler: "radio", heroicons: "signal", radix: "dot" },
  monitor: { lucide: "monitor", phosphor: "monitor", tabler: "device-desktop", heroicons: "computer-desktop", radix: "desktop" },
  disc: { lucide: "disc-3", phosphor: "disc", tabler: "disc", heroicons: "circle-stack", radix: "disc" },
  cloudSun: { lucide: "cloud-sun", phosphor: "cloud-sun", tabler: "cloud-sun", heroicons: "cloud", radix: "sun" },
  loader: { lucide: "loader-pinwheel", phosphor: "spinner", tabler: "loader-2", heroicons: "arrow-path", radix: "reload" },
  pin: { lucide: "pin", phosphor: "push-pin", tabler: "pin", heroicons: "bookmark", radix: "pin-left" },
  pinOff: { lucide: "pin-off", phosphor: "push-pin-slash", tabler: "pin-off", heroicons: "bookmark-slash", radix: "pin-right" },
  mapPin: { lucide: "map-pin", phosphor: "map-pin", tabler: "map-pin", heroicons: "map-pin", radix: "drawing-pin" },
  palette: { lucide: "palette", phosphor: "palette", tabler: "palette", heroicons: "swatch", radix: "mixer-vertical" },
  type: { lucide: "type", phosphor: "text-t", tabler: "typography", heroicons: "pencil-square", radix: "text" },
  gauge: { lucide: "gauge", phosphor: "gauge", tabler: "dashboard", heroicons: "chart-pie", radix: "dashboard" },
  volume: { lucide: "volume-2", phosphor: "speaker-high", tabler: "volume", heroicons: "speaker-wave", radix: "speaker-loud" },
  bell: { lucide: "bell", phosphor: "bell", tabler: "bell", heroicons: "bell", radix: "bell" },
  shield: { lucide: "shield", phosphor: "shield", tabler: "shield", heroicons: "shield-check", radix: "shield" },
  globe: { lucide: "globe", phosphor: "globe", tabler: "world", heroicons: "globe-alt", radix: "globe" },
  dock: { lucide: "dock", phosphor: "app-window", tabler: "dock", heroicons: "squares-plus", radix: "drag-handle-horizontal" },
  timer: { lucide: "timer", phosphor: "timer", tabler: "clock", heroicons: "clock", radix: "stopwatch" },
  arrowRight: { lucide: "arrow-right", phosphor: "arrow-right", tabler: "arrow-right", heroicons: "arrow-right", radix: "arrow-right" },
  "arrow-up": { lucide: "arrow-up", phosphor: "arrow-up", tabler: "arrow-up", heroicons: "arrow-up", radix: "arrow-up" },
  arrowUp: { lucide: "arrow-up", phosphor: "arrow-up", tabler: "arrow-up", heroicons: "arrow-up", radix: "arrow-up" },
  "arrow-up-right": { lucide: "arrow-up-right", phosphor: "arrow-up-right", tabler: "arrow-up-right", heroicons: "arrow-up-right", radix: "arrow-top-right" },
  "arrows-clockwise": { lucide: "refresh-cw", phosphor: "arrows-clockwise", tabler: "refresh", heroicons: "arrow-path", radix: "reload" },
  minus: { lucide: "minus", phosphor: "minus", tabler: "minus", heroicons: "minus", radix: "minus" },
  sun: { lucide: "sun", phosphor: "sun", tabler: "sun", heroicons: "sun", radix: "sun" },
  moon: { lucide: "moon", phosphor: "moon", tabler: "moon", heroicons: "moon", radix: "moon" },
  plus: { lucide: "circle-plus", phosphor: "plus-circle", tabler: "circle-plus", heroicons: "plus-circle", radix: "plus-circled" },
  stickyNote: { lucide: "sticky-note", phosphor: "note", tabler: "note", heroicons: "document", radix: "file-text" },
  appWindow: { lucide: "app-window", phosphor: "app-window", tabler: "app-window", heroicons: "window", radix: "window" },
  layoutGrid: { lucide: "layout-grid", phosphor: "squares-four", tabler: "layout-grid", heroicons: "squares-2x2", radix: "grid" },
  workflow: { lucide: "workflow", phosphor: "tree-structure", tabler: "git-branch", heroicons: "arrow-path", radix: "mixer-horizontal" },
  // Common raw names that appear in components
  "chevron-left": { lucide: "chevron-left", phosphor: "caret-left", tabler: "chevron-left", heroicons: "chevron-left", radix: "chevron-left" },
  "chevron-right": { lucide: "chevron-right", phosphor: "caret-right", tabler: "chevron-right", heroicons: "chevron-right", radix: "chevron-right" },
  "trash-2": { lucide: "trash-2", phosphor: "trash", tabler: "trash", heroicons: "trash", radix: "trash" },
  "file-edit": { lucide: "file-edit", phosphor: "pencil-simple", tabler: "pencil", heroicons: "pencil", radix: "pencil-2" },
  "loader-2": { lucide: "loader-pinwheel", phosphor: "spinner", tabler: "loader-2", heroicons: "arrow-path", radix: "reload" },
  "key-round": { lucide: "key-round", phosphor: "key", tabler: "key", heroicons: "key", radix: "key" },
  "lock": { lucide: "lock", phosphor: "lock-key", tabler: "lock", heroicons: "lock-closed", radix: "lock-closed" },
  "rotate-ccw": { lucide: "rotate-ccw", phosphor: "arrow-counter-clockwise", tabler: "rotate-2", heroicons: "arrow-uturn-left", radix: "rotate-counter-clockwise" },
  "refresh-cw": { lucide: "refresh-cw", phosphor: "arrows-clockwise", tabler: "refresh", heroicons: "arrow-path", radix: "reload" },
  "share-2": { lucide: "share-2", phosphor: "share-network", tabler: "share-3", heroicons: "share", radix: "share-2" },
  "gamepad-2": { lucide: "gamepad-2", phosphor: "game-controller", tabler: "device-gamepad", heroicons: "device-phone-mobile", radix: "magic-wand" },
  gamepad: { lucide: "gamepad-2", phosphor: "game-controller", tabler: "device-gamepad", heroicons: "device-phone-mobile", radix: "magic-wand" },
  swords: { lucide: "swords", phosphor: "sword", tabler: "swords", heroicons: "bolt", radix: "lightning-bolt" },
  layers: { lucide: "layers", phosphor: "stack", tabler: "stack-2", heroicons: "squares-2x2", radix: "layers" },
  database: { lucide: "database", phosphor: "database", tabler: "database", heroicons: "circle-stack", radix: "stack" },
  wifi: { lucide: "wifi", phosphor: "wifi-high", tabler: "wifi", heroicons: "wifi", radix: "dot" },
  "moon-star": { lucide: "moon-star", phosphor: "moon-stars", tabler: "moon-stars", heroicons: "moon", radix: "moon" },
  gem: { lucide: "gem", phosphor: "diamond", tabler: "gem", heroicons: "sparkles", radix: "magic-wand" },
  "layers-3": { lucide: "layers-3", phosphor: "stack", tabler: "layers-3", heroicons: "squares-2x2", radix: "layers" },
  smartphone: { lucide: "smartphone", phosphor: "device-mobile", tabler: "device-mobile", heroicons: "device-phone-mobile", radix: "mobile" },
  "wifi-off": { lucide: "wifi-off", phosphor: "wifi-slash", tabler: "wifi-off", heroicons: "wifi", radix: "cross-1" },
  "circle-check": { lucide: "circle-check", phosphor: "check-circle", tabler: "circle-check", heroicons: "check-circle", radix: "check" },
  "notebook-pen": { lucide: "notebook-pen", phosphor: "notebook", tabler: "notebook", heroicons: "book-open", radix: "file-text" },
  "maximize-2": { lucide: "maximize-2", phosphor: "arrows-out", tabler: "maximize", heroicons: "arrows-pointing-out", radix: "zoom-in" },
  expand: { lucide: "expand", phosphor: "arrows-out", tabler: "arrows-maximize", heroicons: "arrows-pointing-out", radix: "zoom-in" },
  shrink: { lucide: "shrink", phosphor: "arrows-in", tabler: "arrows-minimize", heroicons: "arrows-pointing-in", radix: "zoom-out" },
  zap: { lucide: "zap", phosphor: "lightning", tabler: "bolt", heroicons: "bolt", radix: "lightning-bolt" },
  users: { lucide: "users", phosphor: "users", tabler: "users", heroicons: "users", radix: "people" },
  alert: { lucide: "alert-circle", phosphor: "warning-circle", tabler: "alert-circle", heroicons: "exclamation-circle", radix: "info-circled" },
  x: { lucide: "x", phosphor: "x", tabler: "x", heroicons: "x-mark", radix: "cross-1" },
  send: { lucide: "send", phosphor: "paper-plane", tabler: "send", heroicons: "paper-airplane", radix: "paper-plane" },
  inbox: { lucide: "inbox", phosphor: "tray", tabler: "inbox", heroicons: "inbox", radix: "inbox" },
  archive: { lucide: "archive", phosphor: "archive", tabler: "archive", heroicons: "archive-box", radix: "archive" },
  "alert-triangle": { lucide: "triangle-alert", phosphor: "warning", tabler: "alert-triangle", heroicons: "exclamation-triangle", radix: "triangle-alert" },
  "triangle-alert": { lucide: "triangle-alert", phosphor: "warning", tabler: "alert-triangle", heroicons: "exclamation-triangle", radix: "triangle-alert" },
  "alert-circle": { lucide: "alert-circle", phosphor: "warning-circle", tabler: "alert-circle", heroicons: "exclamation-circle", radix: "info-circled" },
  receipt: { lucide: "receipt", phosphor: "receipt", tabler: "receipt", heroicons: "receipt-percent", radix: "file-text" },
  ghost: { lucide: "ghost", phosphor: "ghost", tabler: "ghost", heroicons: "sparkles", radix: "ghost" },
  coffee: { lucide: "coffee", phosphor: "coffee", tabler: "coffee", heroicons: "mug", radix: "mug" },
  armchair: { lucide: "armchair", phosphor: "armchair", tabler: "armchair", heroicons: "cube", radix: "armchair" },
  trophy: { lucide: "trophy", phosphor: "trophy", tabler: "trophy", heroicons: "trophy", radix: "trophy" },
  "heading-2": { lucide: "heading-2", phosphor: "text-h-two", tabler: "h-2", heroicons: "bars-2", radix: "text" },
  "heading-3": { lucide: "heading-3", phosphor: "text-h-three", tabler: "h-3", heroicons: "bars-3", radix: "text" },
  quote: { lucide: "quote", phosphor: "quotes", tabler: "quote", heroicons: "chat-bubble-left-ellipsis", radix: "quote" },
  unlink: { lucide: "unlink", phosphor: "link-break", tabler: "link-off", heroicons: "link-slash", radix: "link-break" },
  "remove-formatting": { lucide: "remove-formatting", phosphor: "eraser", tabler: "clear-formatting", heroicons: "no-symbol", radix: "cross-1" },
  strikethrough: { lucide: "strikethrough", phosphor: "text-strikethrough", tabler: "strikethrough", heroicons: "minus", radix: "strikethrough" },
  text: { lucide: "text", phosphor: "text-t", tabler: "typography", heroicons: "pencil-square", radix: "text" },
  "hard-drive": { lucide: "hard-drive", phosphor: "hard-drives", tabler: "device-floppy", heroicons: "server", radix: "stack" },
  "external-link": { lucide: "external-link", phosphor: "arrow-up-right", tabler: "external-link", heroicons: "arrow-top-right-on-square", radix: "external-link" },
  "arrow-down": { lucide: "arrow-down", phosphor: "arrow-down", tabler: "arrow-down", heroicons: "arrow-down", radix: "arrow-down" },
  cloud: { lucide: "cloud", phosphor: "cloud", tabler: "cloud", heroicons: "cloud", radix: "cloud" },
  cloudRain: { lucide: "cloud-rain", phosphor: "cloud-rain", tabler: "cloud-rain", heroicons: "cloud", radix: "cloud" },
  "cloud-rain": { lucide: "cloud-rain", phosphor: "cloud-rain", tabler: "cloud-rain", heroicons: "cloud", radix: "cloud" },
  cloudSnow: { lucide: "cloud-snow", phosphor: "cloud-snow", tabler: "cloud-snow", heroicons: "cloud", radix: "cloud" },
  "cloud-snow": { lucide: "cloud-snow", phosphor: "cloud-snow", tabler: "cloud-snow", heroicons: "cloud", radix: "cloud" },
  cloudLightning: { lucide: "cloud-lightning", phosphor: "cloud-lightning", tabler: "cloud-lightning", heroicons: "bolt", radix: "lightning-bolt" },
  "cloud-lightning": { lucide: "cloud-lightning", phosphor: "cloud-lightning", tabler: "cloud-lightning", heroicons: "bolt", radix: "lightning-bolt" },
  cloudFog: { lucide: "cloud-fog", phosphor: "cloud-fog", tabler: "cloud-fog", heroicons: "cloud", radix: "cloud" },
  "cloud-fog": { lucide: "cloud-fog", phosphor: "cloud-fog", tabler: "cloud-fog", heroicons: "cloud", radix: "cloud" },
  cloudMoon: { lucide: "cloud-moon", phosphor: "cloud-moon", tabler: "cloud-moon", heroicons: "cloud", radix: "moon" },
  "cloud-moon": { lucide: "cloud-moon", phosphor: "cloud-moon", tabler: "cloud-moon", heroicons: "cloud", radix: "moon" },
  "cloud-cog": { lucide: "cloud-cog", phosphor: "gear", tabler: "cloud-cog", heroicons: "cog", radix: "gear" },
  "cloud-sun": { lucide: "cloud-sun", phosphor: "cloud-sun", tabler: "cloud-sun", heroicons: "sun", radix: "sun" },
  snowflake: { lucide: "snowflake", phosphor: "snowflake", tabler: "snowflake", heroicons: "snowflake", radix: "component-1" },
  wind: { lucide: "wind", phosphor: "wind", tabler: "wind", heroicons: "arrow-path", radix: "dimensions" },
  droplets: { lucide: "droplets", phosphor: "drop", tabler: "droplet", heroicons: "beaker", radix: "drop" },
  thermometer: { lucide: "thermometer", phosphor: "thermometer", tabler: "thermometer", heroicons: "fire", radix: "value" },
  umbrella: { lucide: "umbrella", phosphor: "umbrella", tabler: "umbrella", heroicons: "cloud", radix: "cover" },
  sunrise: { lucide: "sunrise", phosphor: "sun-horizon", tabler: "sunrise", heroicons: "sun", radix: "sun" },
  leaf: { lucide: "leaf", phosphor: "plant", tabler: "leaf", heroicons: "sparkles", radix: "magic-wand" },
  navigation: { lucide: "navigation", phosphor: "compass", tabler: "navigation", heroicons: "arrow-path", radix: "triangle-right" },
  bold: { lucide: "bold", phosphor: "text-b", tabler: "bold", heroicons: "bold", radix: "font-bold" },
  italic: { lucide: "italic", phosphor: "text-italic", tabler: "italic", heroicons: "italic", radix: "font-italic" },
  underline: { lucide: "underline", phosphor: "text-underline", tabler: "underline", heroicons: "underline", radix: "underline" },
  "align-left": { lucide: "align-left", phosphor: "align-left", tabler: "align-left", heroicons: "bars-3-bottom-left", radix: "align-left" },
  "align-center": { lucide: "align-center", phosphor: "text-align-center", tabler: "align-center", heroicons: "bars-3", radix: "align-center" },
  "align-right": { lucide: "align-right", phosphor: "align-right", tabler: "align-right", heroicons: "bars-3-bottom-right", radix: "align-right" },
  list: { lucide: "list", phosphor: "list-bullets", tabler: "list", heroicons: "list-bullet", radix: "list-bullet" },
  "list-ordered": { lucide: "list-ordered", phosphor: "list-numbers", tabler: "list-numbers", heroicons: "list-numbered", radix: "text-number" },
  "list-collapse": { lucide: "list-collapse", phosphor: "list-bullets", tabler: "list", heroicons: "list-bullet", radix: "list-bullet" },
  "list-plus": { lucide: "list-plus", phosphor: "list-plus", tabler: "list", heroicons: "plus", radix: "plus" },
  "list-todo": { lucide: "list-todo", phosphor: "check-square", tabler: "list-check", heroicons: "check-circle", radix: "check" },
  image: { lucide: "image", phosphor: "image", tabler: "photo", heroicons: "photo", radix: "image" },
  check: { lucide: "check", phosphor: "check", tabler: "check", heroicons: "check", radix: "check" },
  "circle-check-big": { lucide: "circle-check-big", phosphor: "check-circle", tabler: "circle-check", heroicons: "check-circle", radix: "check" },
  "calendar-plus": { lucide: "calendar-plus", phosphor: "calendar-plus", tabler: "calendar-plus", heroicons: "calendar-plus", radix: "calendar" },
  "calendar-check-2": { lucide: "calendar-check-2", phosphor: "calendar-check", tabler: "calendar-check", heroicons: "calendar-days", radix: "calendar" },
  "calendar-clock": { lucide: "calendar-clock", phosphor: "calendar", tabler: "calendar-time", heroicons: "calendar-days", radix: "calendar" },
  "folder-plus": { lucide: "folder-plus", phosphor: "folder-plus", tabler: "folder-plus", heroicons: "folder-plus", radix: "file" },
  "user-round": { lucide: "user-round", phosphor: "user", tabler: "user", heroicons: "user", radix: "person" },
  "settings-2": { lucide: "settings-2", phosphor: "gear", tabler: "settings", heroicons: "cog-8-tooth", radix: "gear" },
  "more-horizontal": { lucide: "more-horizontal", phosphor: "dots-three", tabler: "dots", heroicons: "ellipsis-horizontal", radix: "dots-horizontal" },
  tree: { lucide: "trees", phosphor: "tree", tabler: "trees", heroicons: "sparkles", radix: "component-1" },
  trees: { lucide: "trees", phosphor: "tree", tabler: "trees", heroicons: "sparkles", radix: "component-1" },
  "tree-pine": { lucide: "tree-pine", phosphor: "tree-evergreen", tabler: "trees", heroicons: "sparkles", radix: "component-1" },
  "tree-deciduous": { lucide: "tree-deciduous", phosphor: "tree", tabler: "trees", heroicons: "sparkles", radix: "component-1" },
  forest: { lucide: "trees", phosphor: "tree-evergreen", tabler: "trees", heroicons: "sparkles", radix: "component-1" },
  accessibility: { lucide: "accessibility", phosphor: "wheelchair", tabler: "accessible", heroicons: "sparkles", radix: "component-1" },
  "battery-charging": { lucide: "battery-charging", phosphor: "battery-charging", tabler: "battery-charging", heroicons: "bolt", radix: "lightning-bolt" },
  "briefcase-business": { lucide: "briefcase", phosphor: "briefcase", tabler: "briefcase", heroicons: "briefcase", radix: "archive" },
  download: { lucide: "download", phosphor: "download-simple", tabler: "download", heroicons: "arrow-down-tray", radix: "download" },
  upload: { lucide: "upload", phosphor: "upload-simple", tabler: "upload", heroicons: "arrow-up-tray", radix: "upload" },
  "upload-cloud": { lucide: "upload-cloud", phosphor: "cloud-arrow-up", tabler: "cloud-upload", heroicons: "arrow-up-tray", radix: "upload" },
  keyboard: { lucide: "keyboard", phosphor: "keyboard", tabler: "keyboard", heroicons: "command-line", radix: "code" },
  languages: { lucide: "languages", phosphor: "translate", tabler: "language", heroicons: "language", radix: "globe" },
  terminal: { lucide: "terminal", phosphor: "terminal-window", tabler: "terminal-2", heroicons: "command-line", radix: "code" },
  "wand-sparkles": { lucide: "sparkles", phosphor: "sparkle", tabler: "wand", heroicons: "sparkles", radix: "magic-wand" },
  waveform: { lucide: "waveform", phosphor: "waveform", tabler: "wave-sine", heroicons: "speaker-wave", radix: "speaker-loud" },
  waves: { lucide: "waves", phosphor: "waves", tabler: "waves", heroicons: "sparkles", radix: "component-1" },
  clock: { lucide: "clock", phosphor: "clock", tabler: "clock", heroicons: "clock", radix: "counter-clockwise" },
  cpu: { lucide: "cpu", phosphor: "cpu", tabler: "cpu", heroicons: "cpu-chip", radix: "dashboard" },
  "speaker-high": { lucide: "volume-2", phosphor: "speaker-high", tabler: "volume", heroicons: "speaker-wave", radix: "speaker-loud" },
  sidebar: { lucide: "panel-left", phosphor: "sidebar", tabler: "layout-sidebar", heroicons: "bars-3-bottom-left", radix: "panel-left" },
  "sidebar-simple": { lucide: "panel-left-close", phosphor: "sidebar-simple", tabler: "layout-sidebar-left-collapse", heroicons: "bars-3-bottom-left", radix: "panel-left-minimized" },
  "sidebar-close": { lucide: "panel-left-close", phosphor: "sidebar-simple", tabler: "layout-sidebar-left-collapse", heroicons: "bars-3-bottom-left", radix: "panel-left-minimized" },
  "sidebar-open": { lucide: "panel-left-open", phosphor: "sidebar", tabler: "layout-sidebar-left-expand", heroicons: "bars-3-bottom-left", radix: "panel-left" },
  "panel-left": { lucide: "panel-left", phosphor: "sidebar", tabler: "layout-sidebar", heroicons: "bars-3-bottom-left", radix: "panel-left" },
  "panel-left-close": { lucide: "panel-left-close", phosphor: "sidebar-simple", tabler: "layout-sidebar-left-collapse", heroicons: "bars-3-bottom-left", radix: "panel-left-minimized" },
  "panel-left-open": { lucide: "panel-left-open", phosphor: "sidebar", tabler: "layout-sidebar-left-expand", heroicons: "bars-3-bottom-left", radix: "panel-left" },
  "corners-out": { lucide: "maximize-2", phosphor: "arrows-out", tabler: "maximize", heroicons: "arrows-pointing-out", radix: "zoom-in" },
  "corners-in": { lucide: "minimize-2", phosphor: "arrows-in", tabler: "minimize", heroicons: "arrows-pointing-in", radix: "minimize" },
  "speaker-simple-slash": { lucide: "volume-x", phosphor: "speaker-simple-slash", tabler: "volume-off", heroicons: "speaker-x-mark", radix: "speaker-off" },
  "speaker-simple-high": { lucide: "volume-2", phosphor: "speaker-simple-high", tabler: "volume-2", heroicons: "speaker-wave", radix: "speaker-loud" },
  "speaker-slash": { lucide: "volume-x", phosphor: "speaker-slash", tabler: "volume-off", heroicons: "speaker-x-mark", radix: "speaker-off" },
  "volume-x": { lucide: "volume-x", phosphor: "speaker-slash", tabler: "volume-off", heroicons: "speaker-x-mark", radix: "speaker-off" },
  "floppy-disk": { lucide: "save", phosphor: "floppy-disk", tabler: "device-floppy", heroicons: "archive-box-arrow-down", radix: "file-text" },
  "paper-plane-tilt": { lucide: "send", phosphor: "paper-plane-tilt", tabler: "send", heroicons: "paper-airplane", radix: "paper-plane" },
  "chat-circle": { lucide: "message-circle", phosphor: "chat-circle", tabler: "message-circle", heroicons: "chat-bubble-oval-left", radix: "chat-bubble" },
  refresh: { lucide: "refresh-cw", phosphor: "arrows-clockwise", tabler: "refresh", heroicons: "arrow-path", radix: "reload" },
  drop: { lucide: "droplets", phosphor: "drop", tabler: "droplet", heroicons: "beaker", radix: "drop" },
  lightning: { lucide: "zap", phosphor: "lightning", tabler: "bolt", heroicons: "bolt", radix: "lightning-bolt" },
  "music-notes": { lucide: "music", phosphor: "music-notes", tabler: "music", heroicons: "musical-note", radix: "track-next" },
  habits: { lucide: "target", phosphor: "target", tabler: "target", heroicons: "check-circle", radix: "target" },
  admin: { lucide: "line-chart", phosphor: "chart-bar", tabler: "chart-bar", heroicons: "chart-bar", radix: "bar-chart" },
  microphone: { lucide: "mic", phosphor: "microphone", tabler: "microphone", heroicons: "microphone", radix: "speaker-loud" },
  "microphone-slash": { lucide: "mic-off", phosphor: "microphone-slash", tabler: "microphone-off", heroicons: "speaker-x-mark", radix: "speaker-off" },
};

export function useIconName(name: string, pack: IconPack = "lucide") {
  const entry = MAP[name];
  // Try the pack-specific mapping, then the lucide fallback, then the raw name if it exists in the pack.
  const candidates: (string | undefined)[] = [entry?.[pack], entry?.lucide, iconExists(pack, name) ? name : undefined, entry?.lucide, name];
  for (const candidate of candidates) {
    if (candidate && (pack === "lucide" || iconExists(pack, candidate))) {
      return `${PREFIXES[pack]}:${candidate}`;
    }
  }
  // Last resort: always valid in lucide.
  return `${PREFIXES.lucide}:${entry?.lucide || name}`;
}

function StaticLucideIcon({
  icon: LucideIcon,
  ...props
}: { icon: LucideIconType } & Omit<IconProps, "icon">) {
  return <LucideIcon aria-hidden="true" focusable="false" {...props} />;
}

function IconComponent({
  name,
  pack,
  ...props
}: {
  name: string;
  pack?: IconPack;
} & Omit<IconProps, "icon">) {
  const { settings } = useSettings();
  const iconPack = pack ?? settings.iconPack;

  // Kicks off (or no-ops if already loading/loaded) the lazy fetch for this
  // pack's icon JSON. Until it resolves, useIconName()/iconExists() below
  // safely fall back to lucide-prefixed ids (already loaded eagerly), so
  // this never renders a missing icon — just a lucide-styled one briefly.
  useEffect(() => {
    ensurePackLoaded(iconPack);
  }, [iconPack]);
  usePackLoaded(iconPack);

  const iconId = useIconName(name, iconPack);

  if (iconPack === "lucide") {
    const LucideIcon = getLucideIcon(name);
    if (LucideIcon) {
      return <StaticLucideIcon icon={LucideIcon} {...props} />;
    }
  }

  const [prefix, suffix] = iconId.split(":");
  const valid = prefix && suffix && (iconPack === "lucide" ? true : iconExists(iconPack, suffix));
  const Fallback = valid ? null : getLucideIcon(name);
  if (Fallback) return <StaticLucideIcon icon={Fallback} {...props} />;
  return <IconifyIcon icon={valid ? iconId : `${PREFIXES.lucide}:help-circle`} aria-hidden="true" focusable="false" {...props} />;
}

export const Icon = memo(IconComponent);
