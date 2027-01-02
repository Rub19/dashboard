"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import HelioWriting from "@/components/helio/HelioWriting";
import MarkdownContent from "@/components/MarkdownContent";
import { useToast } from "@/components/ToastProvider";
import type { HelioKey, HelioText } from "@/lib/helio-copy";
import type { Assistant, BrainMessage, BrainResult } from "@/lib/hooks/useBrain";
import { noteHtml } from "@/lib/brain/assistant";
import { useItems } from "@/lib/hooks/useItems";
import { Icon } from "@/lib/icons";

const ICONS: Record<BrainResult["kind"], string> = {
  task: "tasks", done: "check", note: "notes", event: "calendar", focus: "timer", open: "arrow-up-right", look: "palette", remember: "sparkles",
};

const written = new Set<string>();

export default function HelioReply({ message, assistant, t, voice, fresh, onGrow }: { message: BrainMessage; assistant: Assistant; t: HelioText; voice: string; fresh: boolean; onGrow: () => void }) {
  const { error } = useToast();
  const { create } = useItems("notes");
  const [flash, setFlash] = useState<"copied" | "noted" | null>(null);
  const [reading, setReading] = useState(false);
  const [writing, setWriting] = useState(fresh && !!message.content && !written.has(message.id));

  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(null), 1800);
    return () => clearTimeout(id);
  }, [flash]);

  useEffect(() => () => {
    if (reading) window.speechSynthesis.cancel();
  }, [reading]);

  if (message.role === "user") {
    return (
      <li className="helio-me">
        <p>{message.content}</p>
        {message.attachments?.map((file) => (
          <span key={file.id} className="helio-file"><Icon name="file-text" />{file.name}</span>
        ))}
      </li>
    );
  }

  const finish = () => {
    written.add(message.id);
    setWriting(false);
    requestAnimationFrame(onGrow);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setFlash("copied");
    } catch {
      return;
    }
  };

  const keep = async () => {
    const title = message.content.split("\n").find((line) => line.trim())?.replace(/[#*`>-]/g, "").trim().slice(0, 70) || assistant.preferences.assistantName;
    try {
      await create({ title, body: noteHtml(message.content) });
      setFlash("noted");
    } catch {
      error(t("undoFail"));
    }
  };

  const speak = () => {
    window.speechSynthesis.cancel();
    if (reading) return setReading(false);
    const words = new SpeechSynthesisUtterance(message.content.replace(/[#*`>]/g, ""));
    words.lang = voice;
    words.onend = words.onerror = () => setReading(false);
    setReading(true);
    window.speechSynthesis.speak(words);
  };

  const undo = async (result: BrainResult) => {
    if (!(await assistant.revert(message.id, result.id))) error(t("undoFail"));
  };

  return (
    <li className="helio-it" aria-busy={writing}>
      {writing
        ? <HelioWriting content={message.content} onGrow={onGrow} onDone={finish} />
        : message.content && <MarkdownContent content={message.content} className="helio-text" />}
      {!writing && message.results?.map((result) => (
        <div key={result.id} className="helio-done" data-off={result.failed || result.undone || undefined}>
          <span><Icon name={result.failed ? "x" : ICONS[result.kind]} /></span>
          <p>
            <small>{result.undone ? t("undone") : t(`${result.failed ? "fail" : "did"}_${result.kind}` as HelioKey)}</small>
            {result.kind !== "open" && result.kind !== "look" && result.label}
          </p>
          {!result.failed && !result.undone && result.href && <Link href={result.href}>{t("show")}</Link>}
          {!result.failed && !result.undone && assistant.canRevert(result.id) && <button type="button" onClick={() => void undo(result)}>{t("undo")}</button>}
        </div>
      ))}
      {!writing && message.content && (
        <div className="helio-tools">
          <button type="button" onClick={() => void copy()} aria-label={t("copy")} title={t("copy")}><Icon name={flash === "copied" ? "check" : "copy"} /></button>
          <button type="button" onClick={() => void keep()} aria-label={t("toNote")} title={t("toNote")}><Icon name={flash === "noted" ? "check" : "notes"} /></button>
          <button type="button" onClick={speak} aria-label={t(reading ? "hush" : "read")} title={t(reading ? "hush" : "read")} aria-pressed={reading}><Icon name={reading ? "volume-x" : "volume"} /></button>
          {flash && <span role="status">{t(flash)}</span>}
          {message.provider && !flash && <span>{message.provider}</span>}
        </div>
      )}
    </li>
  );
}
