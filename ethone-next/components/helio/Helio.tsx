"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import HelioComposer from "@/components/helio/HelioComposer";
import HelioOrb from "@/components/helio/HelioOrb";
import HelioReply from "@/components/helio/HelioReply";
import HelioTalks from "@/components/helio/HelioTalks";
import HelioTune from "@/components/helio/HelioTune";
import HelioVoice from "@/components/helio/HelioVoice";
import { usePresence } from "@/components/PresenceProvider";
import { useSettings } from "@/components/SettingsProvider";
import { daysFromToday } from "@/lib/brain/context";
import { helioCopy, type HelioKey } from "@/lib/helio-copy";
import { conversationTitle, useBrain } from "@/lib/hooks/useBrain";
import { useUserIdentity } from "@/lib/hooks/useUserIdentity";
import { useVoice } from "@/lib/hooks/useVoice";
import { Icon } from "@/lib/icons";

const VOICES: Record<string, string> = { fr: "fr-FR", en: "en-US", es: "es-ES", de: "de-DE", ja: "ja-JP" };

export default function Helio() {
  const assistant = useBrain();
  const { settings, update } = useSettings();
  const { setBrain } = usePresence();
  const { displayName } = useUserIdentity();
  const [since] = useState(() => Date.now());
  const [side, setSide] = useState<"talks" | "tune" | null>(null);
  const ai = assistant.preferences.assistantName;
  const t = useMemo(() => helioCopy(settings.language, ai), [settings.language, ai]);
  const lang = VOICES[settings.language] ?? "en-US";
  const { ready, enabled, active, loading, busy, error, send } = assistant;
  const messages = useMemo(() => active?.messages ?? [], [active]);
  const end = useRef<HTMLDivElement>(null);
  const question = useRef<string | null>(null);
  const owner = assistant.owner;

  const voice = useVoice({ lang, onHeard: (text) => void send(text) });
  const { speak, listen } = voice;
  const talking = voice.state !== "off";
  const opened = useRef(Date.now());
  const spoken = useRef("");
  const last = messages.at(-1);

  useEffect(() => {
    if (!talking || !last || last.role !== "assistant" || last.id === spoken.current) return;
    const fresh = last.createdAt > opened.current;
    spoken.current = last.id;
    if (!fresh) return;
    const done = last.results?.map((result) => {
      const what = t(`${result.failed ? "fail" : "did"}_${result.kind}` as HelioKey);
      return result.kind === "open" || result.kind === "look" ? what : `${what} : ${result.label}`;
    }) ?? [];
    speak([last.content, ...done].join("\n"));
  }, [last, talking, speak, t]);

  useEffect(() => {
    if (!talking || !error) return;
    const id = setTimeout(listen, 3500);
    return () => clearTimeout(id);
  }, [talking, error, listen]);

  const talk = () => {
    opened.current = Date.now();
    voice.start();
  };

  const follow = () => end.current?.scrollIntoView({ block: "end" });

  useEffect(() => {
    setBrain(busy ? "thinking" : "ready");
    return () => setBrain("ready");
  }, [busy, setBrain]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages.length, loading, error]);

  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get("q")?.trim();
    if (asked) question.current = asked;
  }, []);

  useEffect(() => {
    if (!ready || !enabled || !owner || !question.current) return;
    if (!send(question.current)) return;
    question.current = null;
    window.history.replaceState({}, "", window.location.pathname);
  }, [ready, enabled, owner, send]);

  useEffect(() => {
    if (!side) return;
    const close = (event: KeyboardEvent) => event.key === "Escape" && setSide(null);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [side]);

  const ideas = useMemo(() => {
    const now = new Date();
    const late = assistant.tasks.filter((task) => !task.done && (daysFromToday(task.data?.dueDate as string | undefined, now) ?? 0) < 0).length;
    const next = assistant.events
      .filter((event) => event.startAt && new Date(event.startAt) > now && (daysFromToday(event.startAt, now) ?? 9) < 3)
      .sort((a, b) => String(a.startAt).localeCompare(String(b.startAt)))[0];
    return [
      late > 1 ? t("late", { n: late }) : late === 1 ? t("lateOne") : null,
      next ? t("event", { title: next.title }) : null,
      t("plan"),
      t("write"),
      t("focus"),
    ].filter((idea): idea is string => Boolean(idea)).slice(0, 4);
  }, [assistant.tasks, assistant.events, t]);

  if (!ready) return <div className="helio" aria-busy="true" />;

  if (!enabled) {
    return (
      <div className="helio">
        <div className="helio-empty">
          <HelioOrb />
          <h1>{t("off")}</h1>
          <button type="button" className="helio-on" onClick={() => update({ brainEnabled: true })}>{t("turnOn")}</button>
        </div>
      </div>
    );
  }

  const panel = (id: "talks" | "tune") => setSide((now) => (now === id ? null : id));
  const name = displayName?.split(" ")[0];

  return (
    <div className="helio" data-side={side ?? undefined}>
      <div className="helio-bar">
        <button type="button" onClick={() => panel("talks")} aria-expanded={side === "talks"}><Icon name="list" /><span>{t("talks")}</span></button>
        {messages.length > 0 && <h1>{active ? conversationTitle(active) : ""}</h1>}
        <button type="button" onClick={() => panel("tune")} aria-expanded={side === "tune"}><Icon name="sliders" /><span>{t("tune")}</span></button>
      </div>

      <AnimatePresence>
        {side && (
          <motion.section
            key={side}
            className="helio-side"
            data-side={side}
            aria-label={t(side)}
            initial={{ opacity: 0, x: side === "talks" ? -24 : 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: side === "talks" ? -24 : 24 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <header><h2>{t(side)}</h2><button type="button" onClick={() => setSide(null)} aria-label={t("close")}><Icon name="x" /></button></header>
            {side === "talks" ? <HelioTalks assistant={assistant} t={t} onPick={() => setSide(null)} /> : <HelioTune assistant={assistant} t={t} />}
          </motion.section>
        )}
      </AnimatePresence>

      <div className="helio-scroll">
        {messages.length ? (
          <ol className="helio-thread" aria-live="polite">
            {messages.map((message) => <HelioReply key={message.id} message={message} assistant={assistant} t={t} voice={lang} fresh={message.createdAt > since} onGrow={follow} />)}
            {loading && <li className="helio-wait"><HelioOrb state="thinking" size={34} /><span>{t("thinking")}</span></li>}
            {error && <li className="helio-error" role="alert"><p>{t(error)}</p><button type="button" onClick={assistant.retry}>{t("again")}</button></li>}
          </ol>
        ) : (
          <div className="helio-empty">
            <HelioOrb />
            <h1>{name ? t("hello", { name }) : t("helloAnon")}</h1>
            <div>{ideas.map((idea) => <button key={idea} type="button" onClick={() => send(idea)}>{idea}</button>)}</div>
          </div>
        )}
        <div ref={end} />
      </div>

      <HelioComposer t={t} busy={busy} onSend={send} onStop={assistant.stop} onTalk={voice.supported ? talk : undefined} />

      <AnimatePresence>
        {talking && <HelioVoice voice={voice} thinking={loading} problem={error && t(error)} t={t} />}
      </AnimatePresence>
    </div>
  );
}
