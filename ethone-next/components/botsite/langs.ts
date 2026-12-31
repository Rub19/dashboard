export const BOT_LANGS = ["fr", "en", "es", "de"] as const;
export type BotLang = (typeof BOT_LANGS)[number];
export const BOT_LANG_KEY = "ethone-bot-lang";
export const LANG_NAMES: Record<BotLang, string> = { fr: "Français", en: "English", es: "Español", de: "Deutsch" };

const isBotLang = (v: unknown): v is BotLang => (BOT_LANGS as readonly unknown[]).includes(v);

export function detectBotLang(accountLang?: string): BotLang {
  try {
    const saved = localStorage.getItem(BOT_LANG_KEY);
    if (isBotLang(saved)) return saved;
  } catch {}
  if (isBotLang(accountLang) && accountLang !== "fr") return accountLang;
  const nav = (navigator.languages?.[0] || navigator.language || "").slice(0, 2).toLowerCase();
  return isBotLang(nav) ? nav : "fr";
}
