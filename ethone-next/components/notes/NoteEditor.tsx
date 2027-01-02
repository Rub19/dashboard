"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import RichTextEditor from "@/components/RichTextEditor";
import { Icon } from "@/lib/icons";
import { isPinned, wordCountFromHtml, type NoteRecord } from "@/lib/notes";
import type { NotesText } from "@/lib/notes-copy";

export type NoteDraft = { title: string; body: string };
type SaveState = "idle" | "saving" | "saved" | "unsaved";

const draftKey = (id: string | null) => `ethone:note-draft:${id ?? "new"}`;

function readDraft(id: string | null): NoteDraft | null {
  try {
    const value = JSON.parse(localStorage.getItem(draftKey(id)) ?? "null");
    return value && typeof value.title === "string" && typeof value.body === "string" ? value : null;
  } catch {
    return null;
  }
}

function writeDraft(id: string | null, draft: NoteDraft | null) {
  try {
    if (draft) localStorage.setItem(draftKey(id), JSON.stringify(draft));
    else localStorage.removeItem(draftKey(id));
  } catch {
    return;
  }
}

export default function NoteEditor({
  note,
  t,
  onSave,
  onBack,
  onPin,
  onShare,
  onDownload,
  onRemove,
}: {
  note: NoteRecord | null;
  t: NotesText;
  onSave: (id: string | null, draft: NoteDraft) => Promise<string>;
  onBack: () => void;
  onPin: () => void;
  onShare: (draft: NoteDraft) => void;
  onDownload: (draft: NoteDraft) => void;
  onRemove: () => void;
}) {
  const [first] = useState<NoteDraft>(() => readDraft(note?.id ?? null) ?? { title: note?.title ?? "", body: note?.body ?? "" });
  const [draft, setDraft] = useState(first);
  const [state, setState] = useState<SaveState>("idle");
  const id = useRef(note?.id ?? null);
  const latest = useRef(first);
  const stored = useRef<NoteDraft>({ title: note?.title ?? "", body: note?.body ?? "" });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const running = useRef(false);
  const removed = useRef(false);
  const save = useRef(onSave);
  useEffect(() => {
    save.current = onSave;
  }, [onSave]);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const next = latest.current;
    const same = next.title === stored.current.title && next.body === stored.current.body;
    if (running.current || removed.current || same || (!id.current && !next.title.trim() && !next.body)) return;
    running.current = true;
    setState("saving");
    try {
      const before = id.current;
      id.current = await save.current(before, next);
      stored.current = next;
      if (latest.current === next) {
        writeDraft(before, null);
        setState("saved");
      } else if (before !== id.current) {
        writeDraft(before, null);
        writeDraft(id.current, latest.current);
      }
      running.current = false;
      if (latest.current !== next) void flush();
    } catch {
      running.current = false;
      setState("unsaved");
      timer.current = setTimeout(() => void flush(), 8000);
    }
  }, []);

  useEffect(() => {
    void flush();
    const onHide = () => document.visibilityState === "hidden" && void flush();
    window.addEventListener("online", flush);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("online", flush);
      document.removeEventListener("visibilitychange", onHide);
      void flush();
      clearTimeout(timer.current);
    };
  }, [flush]);

  function change(patch: Partial<NoteDraft>) {
    const next = { ...latest.current, ...patch };
    if (next.title === latest.current.title && next.body === latest.current.body) return;
    latest.current = next;
    setDraft(next);
    writeDraft(id.current, next);
    setState((now) => (now === "unsaved" ? now : "idle"));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 800);
  }

  const words = wordCountFromHtml(draft.body);
  const pinned = note ? isPinned(note) : false;

  return (
    <section className="leaf" aria-label={draft.title || t("fresh")}>
      <header className="leaf__bar">
        <button type="button" className="leaf__back" onClick={onBack}>
          <Icon name="chevron-left" />
          {t("back")}
        </button>
        <p role="status" data-state={state}>
          {state === "unsaved" ? t("unsaved") : state === "saving" ? t("saving") : state === "saved" ? t("saved") : t(words === 1 ? "word" : "words", { n: words })}
        </p>
        {note && (
          <button type="button" onClick={onPin} aria-pressed={pinned} aria-label={t(pinned ? "unpin" : "pin")} title={t(pinned ? "unpin" : "pin")}>
            <Icon name="pin" />
          </button>
        )}
        <button type="button" onClick={() => onShare(latest.current)} disabled={!draft.title && !draft.body} aria-label={t("share")} title={t("share")}>
          <Icon name="share-2" />
        </button>
        <button type="button" onClick={() => onDownload(latest.current)} disabled={!draft.title && !draft.body} aria-label={t("download")} title={t("download")}>
          <Icon name="download" />
        </button>
        {note && (
          <button
            type="button"
            onClick={() => {
              removed.current = true;
              clearTimeout(timer.current);
              writeDraft(id.current, null);
              onRemove();
            }}
            aria-label={t("remove")}
            title={t("remove")}
          >
            <Icon name="trash-2" />
          </button>
        )}
      </header>
      <div className="leaf__scroll">
        <textarea
          className="leaf__title"
          rows={1}
          value={draft.title}
          maxLength={200}
          placeholder={t("titleHint")}
          aria-label={t("titleHint")}
          data-testid="note-title-input"
          onChange={(event) => change({ title: event.target.value.replace(/\n/g, " ") })}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            event.currentTarget.closest(".leaf")?.querySelector<HTMLElement>(".rich__text")?.focus();
          }}
        />
        <RichTextEditor defaultValue={first.body} onChange={(body) => change({ body })} t={t} />
      </div>
    </section>
  );
}
