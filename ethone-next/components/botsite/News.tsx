"use client";

import { useDocTitle } from "@/lib/siteLang";
import { useT } from "./i18n";
import { NEWS } from "./releases";

export default function News() {
  const { t, lang } = useT();
  useDocTitle(t("Nouveautés d’Etho"));
  return (
    <div className="et-wrap et-page">
      <h1>{t("Nouveautés")}</h1>
      <p className="et-lead">{t("Ce qui a changé dans le bot, version par version.")}</p>
      <div className="et-news">
        {NEWS.map((n) => (
          <article key={n.version}>
            <header>
              <time dateTime={n.date}>{new Date(`${n.date}T12:00:00Z`).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" })}</time>
              <span>{n.version}</span>
            </header>
            <div>
              <h2>{t(n.title)}</h2>
              <ul>{n.items.map((i) => <li key={i}>{t(i).split("`").map((s, k) => (k % 2 ? <code key={k}>{s}</code> : s))}</li>)}</ul>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
