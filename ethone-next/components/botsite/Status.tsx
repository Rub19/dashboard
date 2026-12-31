"use client";

import { useEffect, useState } from "react";
import { useDocTitle } from "@/lib/siteLang";
import { useT } from "./i18n";
import { BOT_API } from "./Site";

type Report = { online: boolean; music: boolean; pingMs: number | null; uptimeMs: number; since: string | null; days: { date: string; up: number | null }[] };

export default function Status() {
  const { t, lang } = useT();
  const [report, setReport] = useState<Report | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "down">("loading");
  const [checked, setChecked] = useState("");
  useDocTitle(t("Statut d’Etho"));
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch(`${BOT_API}/api/public/status`, { cache: "no-store", signal: AbortSignal.timeout(10_000) })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((d: Report) => alive && (setReport(d), setState("ok")))
        .catch(() => alive && setState("down"))
        .finally(() => alive && setChecked(new Date().toLocaleTimeString()));
    void load();
    const timer = setInterval(() => !document.hidden && void load(), 60_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);
  const date = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(lang, { day: "numeric", month: "long" });
  const percent = (v: number) => `${(Math.floor(v * 10_000) / 100).toLocaleString(lang)} %`;
  const known = report?.days.filter((d): d is { date: string; up: number } => d.up !== null) ?? [];
  const good = state === "ok" && report?.online;
  const uptime = report ? `${Math.floor(report.uptimeMs / 86_400_000)} ${t("j")} ${Math.floor((report.uptimeMs % 86_400_000) / 3_600_000)} h` : "";
  return (
    <div className="et-wrap et-page">
      <h1>{state === "loading" ? t("Vérification…") : good ? t("Etho répond.") : t("Etho ne répond pas.")}</h1>
      <p className="et-lead">
        {state === "down" ? t("Le serveur du bot n’a pas répondu depuis ton navigateur. Nouvel essai chaque minute.") : good ? t("Dernière vérification à {h}.", { h: checked }) : state === "ok" ? t("Le bot est déconnecté de Discord. Il se reconnecte tout seul.") : " "}
      </p>
      {report && state === "ok" && (
        <>
          <dl className="et-facts">
            <div><dt>{t("Discord")}</dt><dd className={report.online ? "ok" : "bad"}>{report.online ? t("Connecté") : t("Déconnecté")}</dd></div>
            <div><dt>{t("Musique")}</dt><dd className={report.music ? "ok" : "bad"}>{report.music ? t("Disponible") : t("Indisponible")}</dd></div>
            <div><dt>{t("Latence")}</dt><dd>{report.pingMs === null ? "–" : `${report.pingMs} ms`}</dd></div>
            <div><dt>{t("Allumé depuis")}</dt><dd>{uptime}</dd></div>
          </dl>
          <h2>{t("90 derniers jours")}</h2>
          <div className="et-days" role="img" aria-label={known.length ? t("Disponibilité moyenne : {p}", { p: percent(known.reduce((a, d) => a + d.up, 0) / known.length) }) : t("Pas encore de mesure.")}>
            {report.days.map((d) => (
              <span key={d.date} title={`${date(d.date)} : ${d.up === null ? t("pas mesuré") : percent(d.up)}`} className={d.up === null ? "none" : d.up >= 0.995 ? "ok" : d.up >= 0.95 ? "mid" : "bad"} />
            ))}
          </div>
          <p className="et-count">{report.since ? t("Mesuré chaque minute depuis le {d}. Les jours gris n’ont pas été mesurés.", { d: date(report.since) }) : t("Pas encore de mesure.")}</p>
        </>
      )}
    </div>
  );
}
