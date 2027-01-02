"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Archive, ArrowLeft, Copy, Download, Forward, Inbox, MailOpen, Maximize2, Minimize2, Paperclip, Reply, ReplyAll, Send, ShieldAlert, Sparkles, Star, Trash } from "@/components/icons/ph";
import MailAvatar from "@/components/mail/MailAvatar";
import MailBodyViewer from "@/components/mail/MailBodyViewer";
import type { MailAttachment } from "@/lib/hooks/useMail";
import type { MailText } from "@/lib/mail/copy";
import type { ComposeMode, Thread } from "@/lib/mail/compose";

export type ReaderAction = "star" | "read" | "archive" | "trash" | "spam" | "inbox";

type ReaderProps = {
  t: MailText;
  language: string;
  thread: Thread;
  folder: string;
  wide: boolean;
  reduced: boolean;
  onBack: () => void;
  onWide: () => void;
  onAction: (action: ReaderAction) => void;
  onCompose: (mode: ComposeMode) => void;
  onCopy: (address: string) => void;
  onQuick: (text: string) => Promise<boolean>;
  onSuggest: () => Promise<string | null>;
};

function fileSize(bytes: number, language: string) {
  const unit = bytes >= 1048576 ? "megabyte" : "kilobyte";
  const value = bytes >= 1048576 ? bytes / 1048576 : Math.max(1, bytes / 1024);
  return new Intl.NumberFormat(language, { style: "unit", unit, maximumFractionDigits: unit === "megabyte" ? 1 : 0 }).format(value);
}

function FileChip({ file, t, language }: { file: MailAttachment; t: MailText; language: string }) {
  const href = file.content ? `data:application/octet-stream;base64,${file.content}` : /^https?:\/\//i.test(file.url ?? "") ? file.url : undefined;
  const inside = (
    <>
      <Paperclip />
      <span>
        <strong>{file.filename}</strong>
        <small>{href ? fileSize(file.size || 0, language) : t("notKept")}</small>
      </span>
      {href && <Download />}
    </>
  );
  return href ? (
    <a className="mail-file" href={href} download={file.filename} target="_blank" rel="noopener noreferrer" aria-label={t("download", { name: file.filename })}>
      {inside}
    </a>
  ) : (
    <div className="mail-file">{inside}</div>
  );
}

export default function MailReader({ t, language, thread, folder, wide, reduced, onBack, onWide, onAction, onCompose, onCopy, onQuick, onSuggest }: ReaderProps) {
  const last = thread[thread.length - 1];
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [quick, setQuick] = useState("");
  const [busy, setBusy] = useState<"send" | "ai" | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [last.thread_id, last.id]);

  useEffect(() => {
    const area = field.current;
    if (!area) return;
    area.style.height = "auto";
    area.style.height = `${Math.min(area.scrollHeight, 220)}px`;
  }, [quick]);

  async function send() {
    if (!quick.trim() || busy) return;
    setBusy("send");
    if (await onQuick(quick.trim())) setQuick("");
    setBusy(null);
  }

  async function suggest() {
    setBusy("ai");
    const text = await onSuggest();
    if (text) setQuick(text);
    setBusy(null);
    field.current?.focus();
  }

  const starred = thread.some((message) => message.is_starred);
  const away = folder === "archive" || folder === "trash" || folder === "spam";
  const tools: [ReaderAction, typeof Star, string, boolean][] = [
    ["inbox", Inbox, t("restore"), away],
    ["archive", Archive, t("archiveIt"), folder !== "archive"],
    ["trash", Trash, t("trashIt"), folder !== "trash"],
    ["spam", ShieldAlert, t("spamIt"), folder !== "spam" && last.direction !== "outbound"],
    ["read", MailOpen, t(last.is_read ? "markUnread" : "markRead"), last.direction !== "outbound"],
  ];

  return (
    <motion.article className="mail-reader" initial={reduced ? { opacity: 0 } : { opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: reduced ? 0 : 24, transition: { duration: 0.16 } }} transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}>
      <div className="mail-reader__bar">
        <button type="button" className="task-tool mail-reader__back" onClick={onBack} aria-label={t("back")} title={t("back")}>
          <ArrowLeft />
        </button>
        {tools.map(
          ([action, Symbol, label, shown]) =>
            shown && (
              <button key={action} type="button" className="task-tool" onClick={() => onAction(action)} aria-label={label} title={label}>
                <Symbol />
              </button>
            )
        )}
        <button type="button" className="task-tool" data-on={starred} onClick={() => onAction("star")} aria-pressed={starred} aria-label={t(starred ? "unstar" : "star")} title={t(starred ? "unstar" : "star")}>
          <Star />
        </button>
        <button type="button" className="task-tool mail-reader__wide" onClick={onWide} aria-label={t(wide ? "narrow" : "wide")} title={t(wide ? "narrow" : "wide")}>
          {wide ? <Minimize2 /> : <Maximize2 />}
        </button>
      </div>
      <div className="mail-reader__scroll" ref={scroller}>
        <div className="mail-reader__page">
          <h2 data-testid="mail-detail-subject">{thread[0].subject || t("noSubject")}</h2>
          {thread.map((message) => {
            const shown = message === last || open.has(message.id);
            const name = message.from_name || message.from_address || t("unknown");
            return (
              <section key={message.id} className="mail-message" data-open={shown}>
                <header>
                  <MailAvatar name={message.from_name} email={message.from_address} />
                  <button
                    type="button"
                    className="mail-message__who"
                    disabled={message === last}
                    aria-expanded={shown}
                    onClick={() =>
                      setOpen((before) => {
                        const next = new Set(before);
                        if (!next.delete(message.id)) next.add(message.id);
                        return next;
                      })
                    }
                  >
                    <strong>{name}</strong>
                    <span>{shown ? `${t("to")} ${(message.to_addresses ?? []).join(", ") || t("me")}` : message.snippet || message.body_text}</span>
                  </button>
                  <time dateTime={message.received_at}>{new Date(message.received_at).toLocaleString(language, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</time>
                  {shown && (
                    <button type="button" className="task-tool" onClick={() => onCopy(message.from_address)} aria-label={`${t("copyAddress")} ${message.from_address}`} title={message.from_address}>
                      <Copy />
                    </button>
                  )}
                </header>
                <AnimatePresence initial={false}>
                  {shown && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: reduced ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }} className="mail-message__body">
                      <MailBodyViewer msg={message} />
                      {message.attachments?.length > 0 && (
                        <div className="mail-files" role="group" aria-label={t("attachments")}>
                          {message.attachments.map((file, index) => (
                            <FileChip key={`${file.filename}-${index}`} file={file} t={t} language={language} />
                          ))}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            );
          })}
          <div className="mail-answers">
            <button type="button" onClick={() => onCompose("reply")}>
              <Reply />
              {t("reply")}
            </button>
            {(last.to_addresses?.length ?? 0) + (last.cc_addresses?.length ?? 0) > 1 && (
              <button type="button" onClick={() => onCompose("replyAll")}>
                <ReplyAll />
                {t("replyAll")}
              </button>
            )}
            <button type="button" onClick={() => onCompose("forward")}>
              <Forward />
              {t("forward")}
            </button>
          </div>
        </div>
      </div>
      {!away && (
        <form
          className="mail-quick"
          data-busy={busy ?? undefined}
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <button type="button" className="task-tool" onClick={suggest} disabled={busy !== null} aria-label={t("suggest")} title={t("suggest")}>
            <Sparkles />
          </button>
          <textarea
            ref={field}
            rows={1}
            value={quick}
            placeholder={t("quick", { name: (last.direction === "outbound" ? last.to_addresses?.[0] : last.from_name || last.from_address) || t("unknown") })}
            aria-label={t("reply")}
            onChange={(event) => setQuick(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                event.preventDefault();
                void send();
              }
            }}
          />
          <button type="submit" className="mail-quick__send" disabled={!quick.trim() || busy !== null} aria-label={t("send")} title={t("send")}>
            <Send />
          </button>
        </form>
      )}
    </motion.article>
  );
}
