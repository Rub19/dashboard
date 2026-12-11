"use client";

import { useEffect, useState } from "react";
import { BOT_LANGS, BOT_LANG_KEY, type BotLang } from "@/components/botsite/botLandingI18n";

const LANG_EVENT = "ethone-lang";

const isLang = (v: unknown): v is BotLang => typeof v === "string" && (BOT_LANGS as readonly string[]).includes(v);

export function saveSiteLang(lang: BotLang) {
  try {
    localStorage.setItem(BOT_LANG_KEY, lang);
  } catch {}
  window.dispatchEvent(new Event(LANG_EVENT));
}

function pickLang(accountLang?: string): BotLang {
  try {
    const saved = localStorage.getItem(BOT_LANG_KEY);
    if (isLang(saved)) return saved;
  } catch {}
  if (isLang(accountLang) && accountLang !== "fr") return accountLang;
  const nav = (navigator.languages?.[0] || navigator.language || "").slice(0, 2).toLowerCase();
  return isLang(nav) ? nav : "fr";
}

export function useSiteLang(accountLang?: string): BotLang {
  const [lang, setLang] = useState<BotLang>("fr");
  useEffect(() => {
    const sync = () => setLang(pickLang(accountLang));
    sync();
    window.addEventListener(LANG_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(LANG_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [accountLang]);
  return lang;
}

export function useDocTitle(title: string) {
  useEffect(() => {
    const apply = () => {
      if (document.title !== title) document.title = title;
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [title]);
}

export const LEGAL_LINKS: Record<BotLang, { privacy: string; terms: string; cookies: string; legal: string }> = {
  fr: { privacy: "Politique de confidentialité", terms: "Conditions d'utilisation", cookies: "Politique de cookies", legal: "Mentions légales" },
  en: { privacy: "Privacy Policy", terms: "Terms of Service", cookies: "Cookie Policy", legal: "Legal Notice" },
  es: { privacy: "Política de privacidad", terms: "Condiciones de uso", cookies: "Política de cookies", legal: "Aviso legal" },
  de: { privacy: "Datenschutzerklärung", terms: "Nutzungsbedingungen", cookies: "Cookie-Richtlinie", legal: "Impressum" },
};
