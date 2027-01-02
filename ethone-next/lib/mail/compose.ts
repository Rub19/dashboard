import type { MailMessage } from "@/lib/hooks/useMail";
import type { MailText } from "@/lib/mail/copy";

export type Thread = MailMessage[];
export type ComposeMode = "new" | "reply" | "replyAll" | "forward";
export type MailFile = { filename: string; size: number; mime_type: string; content: string };
export type MailDraft = {
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  body: string;
  quote: string;
  aliasId?: string;
  draftId?: string;
  inReplyTo?: string;
  references?: string[];
};

export const MAX_FILE_BYTES = 1.5 * 1024 * 1024;
export const MAX_FILES = 10;
export const EMPTY_DRAFT: MailDraft = { to: [], cc: [], bcc: [], subject: "", body: "", quote: "" };

const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/;

export function readAddress(value: string): string | null {
  const inside = /<([^<>]+)>/.exec(value)?.[1] ?? value;
  const address = inside.trim().replace(/[,;]+$/, "").toLowerCase();
  return EMAIL.test(address) ? address : null;
}

export function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export const textToHtml = (value: string) => escapeHtml(value).replace(/\r?\n/g, "<br>");

export function htmlToText(html: string): string {
  const spaced = html.replace(/\r?\n/g, " ").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|tr|li|h[1-6])>/gi, "\n");
  const doc = new DOMParser().parseFromString(spaced, "text/html");
  doc.querySelectorAll("style,script,title").forEach((node) => node.remove());
  return (doc.body.textContent ?? "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function messageText(message: MailMessage): string {
  return message.body_html ? htmlToText(message.body_html) : message.body_text || message.snippet || "";
}

export function header(message: MailMessage | undefined, name: string): string {
  const found = Object.entries(message?.headers ?? {}).find(([key]) => key.toLowerCase() === name.toLowerCase());
  return found?.[1] ?? "";
}

export const withPrefix = (prefix: "Re" | "Fwd", subject: string) =>
  new RegExp(`^${prefix === "Re" ? "re" : "(fwd|fw|tr)"}\\s*:`, "i").test(subject) ? subject : `${prefix}: ${subject}`;

const unique = (list: (string | undefined)[]) => [...new Set(list.map((item) => item && readAddress(item)).filter(Boolean) as string[])];

export function draftFor(mode: ComposeMode, thread: Thread, mine: string[], t: MailText, when: (iso: string) => string): MailDraft {
  const last = thread[thread.length - 1];
  if (mode === "new" || !last) return EMPTY_DRAFT;
  const name = last.from_name || last.from_address;
  const date = when(last.received_at);
  const text = messageText(last);
  if (mode === "forward") {
    return { ...EMPTY_DRAFT, subject: withPrefix("Fwd", last.subject || ""), quote: `${t("forwardHead", { name, date })}\n\n${text}` };
  }
  const own = new Set(mine.map((address) => address.toLowerCase()));
  const others = (list: (string | undefined)[]) => unique(list).filter((address) => !own.has(address));
  const sent = last.direction === "outbound";
  const main = sent ? unique(last.to_addresses ?? []) : unique([last.reply_to || last.from_address]);
  const all = mode === "replyAll";
  const to = all && !sent ? unique([...main, ...others(last.to_addresses ?? [])]) : main;
  const messageId = header(last, "Message-ID");
  return {
    ...EMPTY_DRAFT,
    to,
    cc: all ? others(last.cc_addresses ?? []).filter((address) => !to.includes(address)) : [],
    subject: withPrefix("Re", last.subject || ""),
    quote: `${t("quoteHead", { name, date })}\n${text.split("\n").map((line) => `> ${line}`).join("\n")}`,
    inReplyTo: messageId || undefined,
    references: [header(last, "References"), messageId].filter(Boolean),
  };
}

export const fullText = (draft: Pick<MailDraft, "body" | "quote">) => (draft.quote ? `${draft.body.trimEnd()}\n\n${draft.quote}` : draft.body);

export function groupThreads(messages: MailMessage[]): Thread[] {
  const threads = new Map<string, Thread>();
  for (const message of messages) {
    const key = message.thread_id || message.id;
    threads.set(key, [...(threads.get(key) ?? []), message]);
  }
  return [...threads.values()].map((thread) => thread.sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at)));
}

export const threadKey = (thread: Thread) => thread[0]?.thread_id || thread[0]?.id;

export type Period = "today" | "yesterday" | "week" | "older";
export function periodOf(iso: string, now: Date): Period {
  const day = new Date(iso);
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime()) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  return days < 7 ? "week" : "older";
}

export function mergeThread(known: Thread, full: Thread): Thread {
  const loaded = new Set(full.map((message) => message.id));
  return [...full, ...known.filter((message) => !loaded.has(message.id))].sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at));
}

export function cleanLocal(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[^a-z0-9._-]/g, "").slice(0, 32);
}

const FIRST = ["lune", "soleil", "vague", "comete", "renard", "colline", "orage", "pixel"];
export function randomLocal() {
  const [pick, number] = crypto.getRandomValues(new Uint32Array(2));
  return `${FIRST[pick % FIRST.length]}-${1000 + (number % 9000)}`;
}
