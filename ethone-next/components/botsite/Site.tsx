"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LEGAL_LINKS, saveSiteLang } from "@/lib/siteLang";
import { useT } from "./i18n";
import { BOT_LANGS, LANG_NAMES, type BotLang } from "./langs";
import "./botsite.css";
import "./site.css";

export const INVITE_URL = "/invite";
export const SUPPORT_URL = "https://discord.gg/WvEcyBuP45";
export const BOT_API = process.env.NEXT_PUBLIC_DISCORD_BOT_API || "https://bot.ethone.dev";

export const NAV = [
  ["/bot/commandes", "Commandes"],
  ["/bot/editeur", "Éditeur"],
  ["/bot/nouveautes", "Nouveautés"],
  ["/bot/statut", "Statut"],
  ["/docs", "Documentation"],
] as const;

function LanguagePicker() {
  const { t, lang } = useT();
  return (
    <select className="et-select" aria-label={t("Langue")} value={lang} onChange={(e) => saveSiteLang(e.target.value as BotLang)}>
      {BOT_LANGS.map((l) => (
        <option key={l} value={l}>{LANG_NAMES[l]}</option>
      ))}
    </select>
  );
}

export default function Site({ children }: { children: ReactNode }) {
  const { t, lang } = useT();
  const path = (usePathname() ?? "").replace(/\/$/, "");
  const [open, setOpen] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    page.current?.scrollTo(0, 0);
  }, [path]);
  const legal = LEGAL_LINKS[lang];
  const links = NAV.map(([href, label]) => (
    <Link key={href} href={href} aria-current={path === href ? "page" : undefined} onClick={() => setOpen(false)}>
      {t(label)}
    </Link>
  ));
  return (
    <div className="botsite et" ref={page}>
      <a className="et-skip" href="#contenu">{t("Aller au contenu")}</a>
      <header className="et-head">
        <div className="et-wrap et-bar">
          <Link href="/bot" className="et-brand" onClick={() => setOpen(false)}>
            <img src="/branding/etho-mark.png" alt="" width={36} height={36} />
            Etho
          </Link>
          <nav className="et-nav" aria-label={t("Navigation principale")}>{links}</nav>
          <div className="et-tools">
            <LanguagePicker />
            <Link href="/bot/connexion" className="et-btn ghost">{t("Console")}</Link>
            <a href={INVITE_URL} className="et-btn">{t("Inviter")}</a>
            <button type="button" className="et-burger" aria-expanded={open} aria-controls="et-menu" aria-label={open ? t("Fermer le menu") : t("Ouvrir le menu")} onClick={() => setOpen((v) => !v)}>
              <span />
              <span />
            </button>
          </div>
        </div>
        {open && (
          <nav id="et-menu" className="et-drawer" aria-label={t("Menu")}>
            {links}
            <Link href="/bot/connexion">{t("Console")}</Link>
            <LanguagePicker />
          </nav>
        )}
      </header>
      <main id="contenu">{children}</main>
      <footer className="et-foot">
        <div className="et-wrap">
          <nav aria-label={t("Bas de page")}>
            {links}
            <Link href="/bot/appel">{t("Faire appel")}</Link>
            <a href={SUPPORT_URL} target="_blank" rel="noreferrer">{t("Serveur d’aide")}</a>
          </nav>
          <nav aria-label={t("Pages légales")}>
            <Link href="/privacy">{legal.privacy}</Link>
            <Link href="/terms">{legal.terms}</Link>
            <Link href="/cookies">{legal.cookies}</Link>
            <Link href="/legal">{legal.legal}</Link>
          </nav>
          <p>{t("Etho n’est pas affilié à Discord Inc.")}</p>
        </div>
      </footer>
    </div>
  );
}
