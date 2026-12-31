"use client";

import { useMemo, useState } from "react";
import docs from "@/data/botDocs.json";
import docsI18n from "@/data/botDocs.i18n.json";
import { useDocTitle } from "@/lib/siteLang";
import { useT } from "./i18n";

type Sub = { name: string; description?: string; syntax?: string };
type Row = { name: string; syntax: string; category: string; description: string; permissions: string[]; subcommands: Sub[] };
const ROWS = docs.commands as Row[];
const CATEGORIES = [...new Set(ROWS.map((c) => c.category))];
const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

export default function Commands() {
  const { t, lang } = useT();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  useDocTitle(t("Commandes d’Etho"));
  const tr = useMemo(() => {
    const dict = lang === "fr" ? {} : (docsI18n as Record<string, Record<string, string>>)[lang];
    return (s: string) => dict[s] ?? s;
  }, [lang]);
  const q = fold(query.replace(/^\//, "").trim());
  const rows = ROWS.filter((c) => (!category || c.category === category) && (!q || fold([c.name, tr(c.description), ...c.subcommands.map((s) => `${s.name} ${tr(s.description ?? "")}`)].join(" ")).includes(q)));
  return (
    <div className="et-wrap et-page">
      <h1>{t("Commandes")}</h1>
      <p className="et-lead">{t("{n} commandes, avec leurs options et les permissions qu’elles demandent.", { n: ROWS.length })}</p>
      <div className="et-filters">
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Chercher une commande")} aria-label={t("Chercher une commande")} />
        <select className="et-select" value={category} onChange={(e) => setCategory(e.target.value)} aria-label={t("Catégorie")}>
          <option value="">{t("Toutes les catégories")}</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{tr(c)}</option>)}
        </select>
      </div>
      <p className="et-count" aria-live="polite">{rows.length ? t("{n} résultats", { n: rows.length }) : t("Aucune commande ne correspond. Essaie un autre mot.")}</p>
      <div className="et-list">
        {rows.map((c) => (
          <details key={c.name}>
            <summary>
              <code>/{c.name}</code>
              <span>{tr(c.description)}</span>
              <small>{tr(c.category)}</small>
            </summary>
            <div>
              {c.syntax && !c.subcommands.length && <pre>{c.syntax}</pre>}
              {c.subcommands.map((s) => (
                <p key={s.name}>
                  <code>{s.syntax ?? `/${c.name} ${s.name}`}</code> {tr(s.description ?? "")}
                </p>
              ))}
              <p className="et-perm">{c.permissions.length ? t("Permission demandée : {p}", { p: c.permissions.map(tr).join(", ") }) : t("Ouverte à tous les membres.")}</p>
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
