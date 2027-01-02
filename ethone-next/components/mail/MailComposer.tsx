"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Paperclip, Send, Sparkles, Trash } from "@/components/icons/ph";
import type { MailAlias } from "@/lib/hooks/useMail";
import { useFocusTrap } from "@/lib/hooks/useFocusTrap";
import type { MailText } from "@/lib/mail/copy";
import { MAX_FILES, MAX_FILE_BYTES, readAddress, type MailDraft, type MailFile } from "@/lib/mail/compose";

const AUTOSAVE_MS = 30000;

type Recipients = "to" | "cc" | "bcc";

function People({ id, label, list, t, autoFocus, onChange, onBad, children }: { id: string; label: string; list: string[]; t: MailText; autoFocus?: boolean; onChange: (list: string[]) => void; onBad: (address: string) => void; children?: React.ReactNode }) {
  const [text, setText] = useState("");
  function commit(value: string) {
    const parts = value.split(/[,;\n]+|\s+(?=[^\s<>]+@)/).map((part) => part.trim()).filter(Boolean);
    const good = parts.map(readAddress);
    const bad = parts.filter((_, index) => !good[index]);
    onChange([...new Set([...list, ...(good.filter(Boolean) as string[])])]);
    setText(bad.join(", "));
    if (bad.length) onBad(bad[0]);
  }
  return (
    <div className="mail-field">
      <label htmlFor={id}>{label}</label>
      <div className="mail-field__people">
        {list.map((address) => (
          <span key={address} className="mail-chip">
            {address}
            <button type="button" onClick={() => onChange(list.filter((item) => item !== address))} aria-label={t("remove", { name: address })}>
              ×
            </button>
          </span>
        ))}
        <input
          id={id}
          type="text"
          inputMode="email"
          autoComplete="off"
          value={text}
          data-autofocus={autoFocus ? "" : undefined}
          placeholder={list.length ? "" : t("address")}
          onChange={(event) => (/[,;\n]$/.test(event.target.value) ? commit(event.target.value) : setText(event.target.value))}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData("text");
            if (/[,;\n]/.test(pasted)) {
              event.preventDefault();
              commit(pasted);
            }
          }}
          onBlur={() => text.trim() && commit(text)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              if (text.trim()) commit(text);
            } else if (event.key === "Backspace" && !text && list.length) onChange(list.slice(0, -1));
          }}
        />
      </div>
      {children}
    </div>
  );
}

type ComposerProps = {
  t: MailText;
  language: string;
  initial: MailDraft;
  aliases: MailAlias[];
  reduced: boolean;
  onClose: (draft: MailDraft, changed: boolean) => void;
  onErase: (draft: MailDraft) => void;
  onSave: (draft: MailDraft) => Promise<string | undefined>;
  onSend: (draft: MailDraft, files: MailFile[]) => Promise<boolean>;
  onImprove: (text: string) => Promise<string | null>;
  onError: (message: string) => void;
};

export default function MailComposer({ t, language, initial, aliases, reduced, onClose, onErase, onSave, onSend, onImprove, onError }: ComposerProps) {
  const [draft, setDraft] = useState<MailDraft>({ ...initial, aliasId: initial.aliasId ?? (aliases.find((alias) => alias.is_primary) ?? aliases[0])?.id });
  const [files, setFiles] = useState<MailFile[]>([]);
  const [copies, setCopies] = useState(initial.cc.length + initial.bcc.length > 0);
  const [quoted, setQuoted] = useState(false);
  const [busy, setBusy] = useState<"send" | "ai" | null>(null);
  const [status, setStatus] = useState("");
  const [over, setOver] = useState(false);
  const [gone, setGone] = useState(false);
  const trap = useFocusTrap<HTMLDivElement>(true);
  const picker = useRef<HTMLInputElement>(null);
  const current = useRef(draft);
  const savedAs = useRef(JSON.stringify(draft));
  const saving = useRef<Promise<unknown> | null>(null);
  current.current = draft;

  const set = (patch: Partial<MailDraft>) => setDraft((before) => ({ ...before, ...patch }));
  const changed = () => JSON.stringify(current.current) !== savedAs.current;
  const ready = draft.to.length + draft.cc.length + draft.bcc.length > 0 && Boolean(draft.subject.trim() || draft.body.trim() || draft.quote || files.length);

  const save = useRef(onSave);
  save.current = onSave;
  useEffect(() => {
    const timer = setInterval(() => {
      const snapshot = JSON.stringify(current.current);
      if (snapshot === savedAs.current || saving.current) return;
      saving.current = save
        .current(current.current)
        .then((id) => {
          savedAs.current = JSON.stringify({ ...JSON.parse(snapshot), draftId: id });
          setDraft((before) => ({ ...before, draftId: id }));
          setStatus(t("savedAt", { time: new Date().toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" }) }));
        })
        .catch(() => setStatus(t("saveFailed")))
        .finally(() => {
          saving.current = null;
        });
    }, AUTOSAVE_MS);
    return () => clearInterval(timer);
  }, [t, language]);

  const close = useRef(() => {});
  close.current = () => void Promise.resolve(saving.current).then(() => onClose(current.current, changed()));
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      close.current();
    };
    document.addEventListener("keydown", key, true);
    return () => document.removeEventListener("keydown", key, true);
  }, []);

  async function addFiles(list: FileList | null) {
    const incoming = [...(list ?? [])];
    if (files.length + incoming.length > MAX_FILES) onError(t("tooMany"));
    const read = await Promise.all(
      incoming.slice(0, Math.max(0, MAX_FILES - files.length)).map(
        (file) =>
          new Promise<MailFile | null>((resolve) => {
            if (file.size > MAX_FILE_BYTES) {
              onError(t("tooBig", { name: file.name }));
              return resolve(null);
            }
            const reader = new FileReader();
            reader.onerror = () => resolve(null);
            reader.onload = () => resolve({ filename: file.name, size: file.size, mime_type: file.type || "application/octet-stream", content: String(reader.result).split(",")[1] ?? "" });
            reader.readAsDataURL(file);
          })
      )
    );
    setFiles((before) => [...before, ...(read.filter(Boolean) as MailFile[])]);
  }

  async function send() {
    if (!ready || busy) return;
    setBusy("send");
    await saving.current;
    if (await onSend(current.current, files)) setGone(true);
    else setBusy(null);
  }

  async function improve() {
    if (!draft.body.trim() || busy) return;
    setBusy("ai");
    const text = await onImprove(draft.body);
    if (text) set({ body: text });
    setBusy(null);
  }

  const people = (key: Recipients, autoFocus = false, children?: React.ReactNode) => (
    <People id={`mail-${key}`} label={t(key)} list={draft[key]} t={t} autoFocus={autoFocus} onChange={(list) => set({ [key]: list })} onBad={(address) => onError(t("badAddress", { address }))}>
      {children}
    </People>
  );

  return createPortal(
    <motion.div className="mail-compose" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { delay: gone && !reduced ? 0.45 : 0, duration: 0.2 } }} onMouseDown={(event) => event.target === event.currentTarget && close.current()}>
      <motion.div
        ref={trap}
        role="dialog"
        aria-modal="true"
        aria-label={t("newMail")}
        className="mail-sheet"
        data-busy={busy ?? undefined}
        initial={reduced ? false : { y: "60%", opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={reduced ? { opacity: 0 } : gone ? { y: "-120vh", x: "18vw", scale: 0.35, rotate: 9, transition: { duration: 0.6, ease: [0.6, 0, 0.8, 0.3] } } : { y: "60%", opacity: 0, transition: { duration: 0.22 } }}
        transition={{ type: "spring", bounce: 0.1, duration: 0.55 }}
        onDragOver={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOver(true);
        }}
        onDragLeave={(event) => !event.currentTarget.contains(event.relatedTarget as Node) && setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOver(false);
          void addFiles(event.dataTransfer.files);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            void send();
          }
        }}
      >
        <header>
          <button type="button" onClick={() => close.current()}>
            {t("close")}
          </button>
          <h2>{draft.subject || t("newMail")}</h2>
          <button type="button" className="mail-sheet__send" onClick={send} disabled={!ready || busy !== null}>
            <Send />
            {t(busy === "send" ? "sending" : "send")}
          </button>
        </header>
        <div className="mail-sheet__fields">
          {people(
            "to",
            !initial.to.length,
            !copies && (
              <button type="button" className="mail-field__more" onClick={() => setCopies(true)}>
                {t("cc")} {t("bcc")}
              </button>
            )
          )}
          {copies && people("cc")}
          {copies && people("bcc")}
          {aliases.length > 1 && (
            <div className="mail-field">
              <label htmlFor="mail-from">{t("from")}</label>
              <select id="mail-from" value={draft.aliasId} onChange={(event) => set({ aliasId: event.target.value })}>
                {aliases.map((alias) => (
                  <option key={alias.id} value={alias.id}>
                    {alias.alias}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="mail-field">
            <label htmlFor="mail-subject">{t("object")}</label>
            <input id="mail-subject" value={draft.subject} maxLength={300} onChange={(event) => set({ subject: event.target.value })} />
          </div>
        </div>
        <div className="mail-sheet__page">
          <textarea value={draft.body} placeholder={t("body")} aria-label={t("body")} data-autofocus={initial.to.length ? "" : undefined} onChange={(event) => set({ body: event.target.value })} />
          {draft.quote && (
            <div className="mail-sheet__quote">
              <button type="button" aria-expanded={quoted} onClick={() => setQuoted((value) => !value)}>
                {t(quoted ? "hideOriginal" : "showOriginal")}
              </button>
              {quoted && <pre>{draft.quote}</pre>}
            </div>
          )}
          {files.length > 0 && (
            <div className="mail-files">
              {files.map((file, index) => (
                <span key={`${file.filename}-${index}`} className="mail-chip">
                  <Paperclip />
                  {file.filename}
                  <button type="button" onClick={() => setFiles((before) => before.filter((_, place) => place !== index))} aria-label={t("remove", { name: file.filename })}>
                    ×
                  </button>
                </span>
              ))}
              <small>{t("filesNotDrafted")}</small>
            </div>
          )}
        </div>
        <footer>
          <button type="button" onClick={() => picker.current?.click()}>
            <Paperclip />
            {t("attach")}
          </button>
          <button type="button" className="mail-sheet__ai" onClick={improve} disabled={!draft.body.trim() || busy !== null}>
            <Sparkles />
            {t("improve")}
          </button>
          <span role="status">{status}</span>
          <button type="button" className="task-tool" onClick={() => onErase(current.current)} aria-label={t("erase")} title={t("erase")}>
            <Trash />
          </button>
          <input
            ref={picker}
            type="file"
            multiple
            hidden
            onChange={(event) => {
              void addFiles(event.target.files);
              event.target.value = "";
            }}
          />
        </footer>
        <AnimatePresence>
          {over && (
            <motion.div className="mail-sheet__drop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {t("dropHere")}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>,
    document.body
  );
}
