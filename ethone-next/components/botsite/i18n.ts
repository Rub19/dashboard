"use client";

import { useCallback } from "react";
import { useSiteLang } from "@/lib/siteLang";
import type { BotLang } from "./langs";
import dictionary from "./dictionary.json";

const DICT = dictionary as Record<string, Partial<Record<BotLang, string>>>;

export type T = (fr: string, vars?: Record<string, string | number>) => string;

export function translate(lang: BotLang, fr: string, vars: Record<string, string | number> = {}): string {
  const text = lang === "fr" ? fr : (DICT[fr]?.[lang] ?? fr);
  return text.replace(/\{(\w+)\}/g, (all, k: string) => (k in vars ? String(vars[k]) : all));
}

export function useT(): { t: T; lang: BotLang } {
  const lang = useSiteLang();
  const t = useCallback<T>((fr, vars) => translate(lang, fr, vars), [lang]);
  return { t, lang };
}
