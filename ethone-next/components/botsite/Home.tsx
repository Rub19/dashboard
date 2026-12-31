"use client";

import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import docs from "@/data/botDocs.json";
import { useDocTitle } from "@/lib/siteLang";
import { useMotionPref } from "@/lib/hooks/useMotionPref";
import { useT, type T } from "./i18n";
import Message, { ButtonRow, Post, type ShowButton } from "./message/Message";
import type { Script } from "./message/script";
import { BOT_API, INVITE_URL } from "./Site";

const LINES = ["La ville dort encore", "Nos voix montent dans le salon", "Et tout le monde chante"];
const WORD = 420;
const PAUSE = 900;

function useKaraoke(lines: string[], still: boolean) {
  const words = useMemo(() => lines.map((l) => l.split(" ")), [lines]);
  const spans = useMemo(() => words.map((w) => w.length * WORD + PAUSE), [words]);
  const total = spans.reduce((a, b) => a + b, 0);
  const [at, setAt] = useState(WORD * 2.5);
  useEffect(() => {
    if (still) return;
    const start = Date.now();
    const timer = setInterval(() => {
      if (!document.hidden) setAt((Date.now() - start) % total);
    }, 80);
    return () => clearInterval(timer);
  }, [still, total]);
  let line = 0;
  let inside = at;
  while (line < spans.length - 1 && inside >= spans[line]) inside -= spans[line++];
  return { words: words[line], sung: inside / WORD, next: lines[(line + 1) % lines.length], ratio: at / total };
}

function Player({ t }: { t: T }) {
  const { reduced } = useMotionPref();
  const lines = useMemo(() => LINES.map((l) => t(l)), [t]);
  const k = useKaraoke(lines, reduced);
  const row1: ShowButton[] = [{ icon: "p_prev" }, { icon: "p_pause", tone: "primary" }, { icon: "p_next" }, { icon: "p_shuffle" }, { icon: "p_repeat" }];
  const row2: ShowButton[] = [{ icon: "p_mic", label: t("Paroles en direct") }, { icon: "p_list", label: t("File ({n})", { n: 4 }) }, { icon: "p_stats", label: t("Stats") }, { icon: "p_heart" }];
  const filled = Math.max(1, Math.round(k.ratio * 16));
  return (
    <div className="et-stage">
      <div className="et-lyrics" aria-hidden>
        <p>
          {k.words.map((w, i) => (
            <span key={`${w}${i}`} style={{ backgroundSize: `${Math.min(1, Math.max(0, k.sung - i)) * 100}% 100%` }}>{w}</span>
          ))}
        </p>
        <p className="next">{k.next}</p>
      </div>
      <div className="et-screen">
        <Post>
          <div className="dm-box">
            <div className="dm-stack">
              <div className="dm-section">
                <div className="dm-stack tight">
                  <p className="dm-h2">{t("Salon ouvert")}</p>
                  <p>{t("Exemple de titre")}</p>
                  <p className="dm-small">{t("Ajouté par {nom}", { nom: "@membre" })}</p>
                </div>
                <span className="dm-thumb et-cover" aria-hidden />
              </div>
              <p className="et-bartext" aria-hidden>{"━".repeat(filled - 1)}●{"━".repeat(16 - filled)}</p>
              <ButtonRow buttons={row1} />
              <ButtonRow buttons={row2} />
              <ButtonRow buttons={[{ icon: "p_open", label: t("Ouvrir le lecteur"), tone: "primary" }]} />
            </div>
          </div>
        </Post>
      </div>
    </div>
  );
}

type Job = { id: string; name: string; title: string; text: string; commands: string[]; script: Script; buttons?: ShowButton[] };

function jobs(t: T): Job[] {
  const box = (accent: number, ...content: string[]): Script => ({ v2: true, components: [{ type: 17, accent_color: accent, components: content.map((c) => ({ type: 10 as const, content: c })) }] });
  return [
    {
      id: "protection",
      name: t("Protection"),
      title: t("Il annule, puis il t’explique."),
      text: t("Bans en série, salons supprimés, bots inconnus : {n} protections, chacune avec son seuil et sa réponse. Etho retire les rôles de l’auteur et répare ce qui peut l’être.", { n: docs.protections.length }),
      commands: ["antiraid", "protection", "automod"],
      script: box(0xf2555a, `### ${t("Bans en série arrêtés")}\n${t("**@ancien-modo** a banni 5 membres en 40 secondes.")}`, `${t("Rôles retirés")}\n${t("5 membres débannis")}`),
      buttons: [{ label: t("Voir le détail") }],
    },
    {
      id: "moderation",
      name: t("Modération"),
      title: t("Chaque sanction laisse une trace."),
      text: t("Avertissements, exclusions, expulsions et bannissements, avec raison et historique. Les membres peuvent contester, l’équipe voit qui a fait quoi."),
      commands: ["warn", "timeout", "ban", "warnings"],
      script: box(0xffc53d, `### ${t("Avertissement")}\n${t("**Membre** : @membre\n**Raison** : publicité dans le salon général")}`, `-# ${t("2e avertissement en 30 jours")}`),
    },
    {
      id: "tickets",
      name: t("Tickets"),
      title: t("Une demande, un salon, une équipe."),
      text: t("Les membres ouvrent un ticket d’un bouton. L’équipe prend en charge, répond, ferme, et garde la transcription."),
      commands: ["ticket"],
      script: box(0xf4f4f6, `## ${t("Besoin d’aide ?")}\n${t("Choisis un sujet, l’équipe te répond dans un salon privé.")}`),
      buttons: [{ label: t("Ouvrir un ticket"), tone: "primary" }],
    },
    {
      id: "accueil",
      name: t("Accueil"),
      title: t("La première minute compte."),
      text: t("Message et carte d’accueil, rôles automatiques, vérification avant d’entrer, règlement à accepter."),
      commands: ["bienvenue", "verification"],
      script: box(0x4cc38a, `## ${t("Bienvenue {user}")}\n${t("Tu es le membre n° {count}. Lis le règlement puis choisis tes rôles.")}`),
      buttons: [{ label: t("Lire le règlement") }, { label: t("Choisir mes rôles") }],
    },
    {
      id: "vie",
      name: t("Communauté"),
      title: t("De quoi revenir demain."),
      text: t("Niveaux, monnaie, sondages, concours, anniversaires, suggestions et mini-jeux. Tu allumes seulement ce qui va à ton serveur."),
      commands: ["rank", "giveaway", "poll", "daily"],
      script: box(0xffc53d, `### ${t("Concours : un mois de Nitro")}\n${t("Fin dans 2 jours · 1 gagnant")}`),
      buttons: [{ label: t("Participer"), tone: "primary" }, { label: t("{n} participants", { n: 38 }) }],
    },
  ];
}

function Jobs({ t }: { t: T }) {
  const list = useMemo(() => jobs(t), [t]);
  const [at, setAt] = useState(0);
  const job = list[at];
  const known = new Set(docs.commands.map((c) => c.name));
  const move = (e: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (at + step + list.length) % list.length;
    setAt(next);
    document.getElementById(`job-${list[next].id}`)?.focus();
  };
  return (
    <section className="et-wrap et-jobs" aria-labelledby="jobs">
      <h2 id="jobs">{t("Ce qu’il fait pour toi")}</h2>
      <div className="et-jobgrid">
        <div role="tablist" aria-label={t("Fonctions")} className="et-tabs" onKeyDown={move}>
          {list.map((j, i) => (
            <button key={j.id} id={`job-${j.id}`} type="button" role="tab" aria-selected={i === at} aria-controls="job-panel" tabIndex={i === at ? 0 : -1} onClick={() => setAt(i)}>
              {j.name}
            </button>
          ))}
        </div>
        <div role="tabpanel" id="job-panel" aria-labelledby={`job-${job.id}`} className="et-job">
          <div>
            <h3>{job.title}</h3>
            <p>{job.text}</p>
            <p className="et-cmds">{job.commands.filter((c) => known.has(c)).map((c) => <code key={c}>/{c}</code>)}</p>
          </div>
          <div className="et-screen">
            <Post>
              <Message script={job.script} vars={{ user: "@membre", count: "128" }} />
              {job.buttons && <ButtonRow buttons={job.buttons} />}
            </Post>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const { t } = useT();
  const [stats, setStats] = useState<{ guilds: number; members: number; commands: number } | null>(null);
  useDocTitle(t("Etho, le bot Discord qui fait tourner ton serveur"));
  useEffect(() => {
    const stop = new AbortController();
    fetch(`${BOT_API}/api/public/stats`, { signal: stop.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => typeof d?.guilds === "number" && setStats(d))
      .catch(() => {});
    return () => stop.abort();
  }, []);
  return (
    <>
      <section className="et-hero">
        <div className="et-wrap et-herogrid">
          <div>
            <h1>{t("Etho fait tourner ton serveur.")}</h1>
            <p className="et-lead">{t("Musique avec paroles en direct, protection, modération, tickets, niveaux. Tu allumes seulement ce qui te sert.")}</p>
            <p className="et-actions">
              <a href={INVITE_URL} className="et-btn big">{t("Inviter Etho")}</a>
              <Link href="/bot/connexion" className="et-btn ghost big">{t("Ouvrir la console")}</Link>
            </p>
            {stats && <p className="et-live">{t("En ce moment : {g} serveurs, {m} membres, {c} commandes.", { g: stats.guilds, m: stats.members, c: stats.commands })}</p>}
          </div>
          <Player t={t} />
        </div>
      </section>
      <Jobs t={t} />
      <section className="et-quiet">
        <div className="et-wrap">
          <h2>{t("Rien ne change sans toi.")}</h2>
          <p>{t("À son arrivée, Etho poste un seul message, pour choisir ta langue et tes modules. Il ne sanctionne personne et ne touche à aucun salon avant que tu le décides. Chaque module s’allume et s’éteint en un clic, et tes réglages sont effacés 30 jours après son départ.")}</p>
        </div>
      </section>
      <section className="et-wrap et-duo">
        <div>
          <h2>{t("Dessine tes messages, sans compte.")}</h2>
          <p>{t("Clique sur un élément pour le modifier, regarde le résultat en direct, puis colle le script dans Etho ou partage le lien.")}</p>
          <p className="et-actions"><Link href="/bot/editeur" className="et-btn">{t("Ouvrir l’éditeur")}</Link></p>
        </div>
        <div>
          <h2>{t("Un lecteur à écran partagé.")}</h2>
          <p>{t("Ouvre-le dans un salon vocal avec `/music player` : recherche, file, paroles mot par mot, filtres, et duels où le salon vote pour le meilleur titre.").split("`").map((s, i) => (i % 2 ? <code key={i}>{s}</code> : s))}</p>
        </div>
      </section>
    </>
  );
}
