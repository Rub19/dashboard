"use client";

import { useCallback, useEffect, useState } from "react";
import { useDocTitle } from "@/lib/siteLang";
import { useT } from "./i18n";
import { BOT_API } from "./Site";

type Case = {
  guild: { id: string; name: string; icon: string | null };
  caseNumber: number;
  action: string;
  reason: string;
  createdAt: string;
  question: string;
  appeal: { status: "pending" | "accepted" | "refused"; createdAt: string; decidedAt: string | null } | null;
  blocked: string | null;
};
const KIND = { pending: "En attente", accepted: "Acceptée", refused: "Refusée" };
const LINES: Record<string, string> = { WARN: "Avertissement", TIMEOUT: "Mute", TEMPBAN: "Ban temporaire", BAN: "Bannissement" };
const MIN = 10;

function AppealForm({ item, onSent }: { item: Case; onSent: () => void }) {
  const { t } = useT();
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const id = `appel-${item.guild.id}-${item.caseNumber}`;
  const send = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`${BOT_API}/api/appeals`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guildId: item.guild.id, caseNumber: item.caseNumber, answer: answer.trim() }),
        signal: AbortSignal.timeout(15_000),
      });
      if (res.ok) return onSent();
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? t("L’envoi a échoué. Réessaie dans un instant."));
    } catch {
      setError(t("L’envoi a échoué. Réessaie dans un instant."));
    }
    setBusy(false);
  };
  return (
    <form
      className="et-appeal"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <label htmlFor={id}>{item.question || t("Pourquoi lever cette sanction ?")}</label>
      <textarea id={id} value={answer} rows={5} minLength={MIN} maxLength={1000} required onChange={(e) => setAnswer(e.target.value)} />
      <button type="submit" className="et-btn" disabled={busy || answer.trim().length < MIN}>{busy ? t("Envoi…") : t("Envoyer l’appel")}</button>
      <p role="status" className="et-error">{error}</p>
    </form>
  );
}

export default function Appeal() {
  const { t, lang } = useT();
  const [state, setState] = useState<"loading" | "guest" | "ok" | "down">("loading");
  const [cases, setCases] = useState<Case[]>([]);
  const [name, setName] = useState("");
  const [refused, setRefused] = useState(false);
  useDocTitle(t("Faire appel d’une sanction"));
  const load = useCallback(async () => {
    try {
      const res = await fetch(`${BOT_API}/api/appeals`, { credentials: "include", cache: "no-store", signal: AbortSignal.timeout(10_000) });
      if (res.status === 401) return setState("guest");
      if (!res.ok) throw new Error(String(res.status));
      const body = (await res.json()) as { user: { username: string }; cases: Case[] };
      setCases(body.cases);
      setName(body.user.username);
      setState("ok");
    } catch {
      setState("down");
    }
  }, []);
  useEffect(() => {
    setRefused(new URLSearchParams(window.location.search).get("bot_auth") === "failed");
    void load();
  }, [load]);
  const connect = () => {
    window.location.href = `${BOT_API}/api/auth/login?return_to=${encodeURIComponent(window.location.origin + window.location.pathname)}`;
  };
  const date = (iso: string) => new Date(iso).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" });
  return (
    <div className="et-wrap et-page">
      <h1>{t("Fais appel d’une sanction.")}</h1>
      <p className="et-lead">{t("Connecte-toi avec Discord : tu vois tes sanctions sur les serveurs qui acceptent les appels, et l’équipe reçoit ta réponse dans son salon.")}</p>
      {state === "loading" && <p className="et-count" role="status">{t("Chargement…")}</p>}
      {state === "down" && (
        <div className="et-login">
          <p className="et-error" role="status">{t("Etho ne répond pas pour le moment.")}</p>
          <button type="button" className="et-btn" onClick={() => void load()}>{t("Réessayer")}</button>
        </div>
      )}
      {state === "guest" && (
        <div className="et-login">
          <button type="button" className="et-btn big" onClick={connect}>{t("Continuer avec Discord")}</button>
          <p role="status" className="et-error">{refused ? t("La connexion a été annulée.") : ""}</p>
        </div>
      )}
      {state === "ok" && (
        <>
          <p className="et-count">{cases.length ? t("Connecté : {name}.", { name }) : t("Connecté : {name}. Aucune sanction ne peut faire l’objet d’un appel.", { name })}</p>
          <div className="et-news">
            {cases.map((c) => (
              <article key={`${c.guild.id}-${c.caseNumber}`}>
                <header>
                  {date(c.createdAt)}
                  <span>{t("Dossier n°{n}", { n: c.caseNumber })}</span>
                </header>
                <div>
                  <h2>{c.guild.name}</h2>
                  <p>{t(LINES[c.action] ?? c.action)}{c.reason ? ` · ${c.reason}` : ""}</p>
                  {c.appeal ? <p className="et-count" role="status">{t("Appel envoyé le {d}.", { d: date(c.appeal.createdAt) })} {t(KIND[c.appeal.status])}</p> : c.blocked ? <p className="et-count">{c.blocked}</p> : <AppealForm item={c} onSent={() => void load()} />}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
