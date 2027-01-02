"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/lib/icons";
import type { NotesText } from "@/lib/notes-copy";

const ALLOWED_TAGS = new Set([
  "P",
  "BR",
  "STRONG",
  "B",
  "EM",
  "I",
  "U",
  "S",
  "STRIKE",
  "DEL",
  "UL",
  "OL",
  "LI",
  "H1",
  "H2",
  "H3",
  "BLOCKQUOTE",
  "A",
  "PRE",
  "CODE",
  "IMG",
]);
const STRIP_ENTIRELY = new Set([
  "SCRIPT",
  "STYLE",
  "IFRAME",
  "OBJECT",
  "EMBED",
  "SVG",
  "FORM",
  "INPUT",
  "BUTTON",
  "LINK",
  "META",
  "BASE",
  "NOSCRIPT",
]);
const ALLOWED_ATTRS: Record<string, Set<string>> = {
  A: new Set(["href", "target", "rel"]),
  CODE: new Set(["class"]),
  IMG: new Set(["src", "alt", "class"]),
};

function safeHref(value: string): string {
  const raw = String(value || "").trim();
  if (!raw) return "";
  try {
    const url = new URL(raw, "https://ethone.invalid/");
    if (!["http:", "https:"].includes(url.protocol)) return "";
    return raw;
  } catch {
    return "";
  }
}

function looksLikeHtml(value: string): boolean {
  return /<\/?[a-z][\s\S]*/i.test(String(value || ""));
}

function plainTextToHtml(text: string): string {
  const container = document.createElement("div");
  const paragraphs = String(text || "").split(/\n{2,}/);
  paragraphs.forEach((paragraph) => {
    const p = document.createElement("p");
    const lines = paragraph.split("\n");
    lines.forEach((line, index) => {
      if (index > 0) p.append(document.createElement("br"));
      p.append(document.createTextNode(line));
    });
    container.append(p);
  });
  return container.innerHTML;
}

function toEditableHtml(content: string): string {
  const raw = String(content || "");
  if (!raw) return "";
  return sanitizeRichText(looksLikeHtml(raw) ? raw : plainTextToHtml(raw));
}

export const toSafeHtml = toEditableHtml;

export function stripHtml(html: string): string {
  const doc = new DOMParser().parseFromString(String(html || ""), "text/html");
  return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
}

export function sanitizeRichText(html: string): string {
  const doc = new DOMParser().parseFromString(String(html || ""), "text/html");
  sanitizeChildren(doc.body);
  return doc.body.innerHTML;
}

function sanitizeChildren(node: Node) {
  Array.from(node.childNodes).forEach((child) => {
    if (child.nodeType === Node.COMMENT_NODE) {
      child.remove();
      return;
    }
    if (child.nodeType === Node.TEXT_NODE) return;
    if (child.nodeType !== Node.ELEMENT_NODE) {
      child.remove();
      return;
    }
    const el = child as Element;
    const tag = el.tagName.toUpperCase();
    if (STRIP_ENTIRELY.has(tag)) {
      el.remove();
      return;
    }
    if (!ALLOWED_TAGS.has(tag)) {
      sanitizeChildren(el);
      while (el.firstChild) node.insertBefore(el.firstChild, el);
      el.remove();
      return;
    }
    const allowed = ALLOWED_ATTRS[tag];
    Array.from(el.attributes).forEach((attr) => {
      if (!allowed?.has(attr.name)) el.removeAttribute(attr.name);
    });
    if (tag === "A") {
      const safe = safeHref(el.getAttribute("href") || "");
      if (safe) {
        el.setAttribute("href", safe);
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noopener noreferrer");
      } else {
        el.removeAttribute("href");
      }
    }
    if (tag === "IMG") {
      const safe = safeHref(el.getAttribute("src") || "");
      if (safe) {
        el.setAttribute("src", safe);
        el.classList.add("rounded", "max-w-full");
      } else {
        el.remove();
        return;
      }
    }
    sanitizeChildren(el);
  });
}

const INLINE_TOOLS = [
  { command: "bold", icon: "bold", label: "bold" },
  { command: "italic", icon: "italic", label: "italic" },
  { command: "underline", icon: "underline", label: "underline" },
  { command: "strikeThrough", icon: "strikethrough", label: "strike" },
] as const;

const BLOCK_TOOLS = [
  { value: "P", label: "text" },
  { value: "H1", label: "heading" },
  { value: "H2", label: "subheading" },
  { value: "BLOCKQUOTE", label: "quote" },
  { value: "PRE", label: "code" },
] as const;

type Format = { bold: boolean; italic: boolean; underline: boolean; strikeThrough: boolean; block: string; list: boolean; orderedList: boolean; link: boolean };
const PLAIN: Format = { bold: false, italic: false, underline: false, strikeThrough: false, block: "P", list: false, orderedList: false, link: false };

function caretOffset(root: HTMLElement): number {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || !root.contains(sel.anchorNode)) return -1;
  const range = sel.getRangeAt(0).cloneRange();
  range.selectNodeContents(root);
  range.setEnd(sel.anchorNode as Node, sel.anchorOffset);
  return range.toString().length;
}

function restoreCaret(root: HTMLElement, offset: number): void {
  if (offset < 0) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let remaining = offset;
  let node = walker.nextNode();
  let last: Node | null = null;
  while (node) {
    const len = node.textContent?.length ?? 0;
    if (remaining <= len) {
      const range = document.createRange();
      range.setStart(node, remaining);
      range.collapse(true);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      return;
    }
    remaining -= len;
    last = node;
    node = walker.nextNode();
  }
  if (last) {
    const range = document.createRange();
    range.setStart(last, last.textContent?.length ?? 0);
    range.collapse(true);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }
}

export default function RichTextEditor({ defaultValue = "", onChange, t }: { defaultValue?: string; onChange?: (html: string) => void; t: NotesText }) {
  const ref = useRef<HTMLDivElement>(null);
  const range = useRef<Range | null>(null);
  const [empty, setEmpty] = useState(!defaultValue);
  const [format, setFormat] = useState(PLAIN);
  const [asking, setAsking] = useState<"link" | "image" | null>(null);
  const [address, setAddress] = useState("");
  const [bad, setBad] = useState(false);

  useEffect(() => {
    if (ref.current && ref.current.innerHTML !== defaultValue) {
      ref.current.innerHTML = toEditableHtml(defaultValue);
      setEmpty(!ref.current.textContent && !ref.current.querySelector("img, li"));
    }
  }, [defaultValue]);

  function readFormat() {
    if (!ref.current) return;
    const block = String(document.queryCommandValue("formatBlock") || "").toUpperCase();
    const anchor = window.getSelection()?.anchorNode;
    setFormat({
      bold: document.queryCommandState("bold"),
      italic: document.queryCommandState("italic"),
      underline: document.queryCommandState("underline"),
      strikeThrough: document.queryCommandState("strikeThrough"),
      block: BLOCK_TOOLS.some((tool) => tool.value === block) ? block : "P",
      list: document.queryCommandState("insertUnorderedList"),
      orderedList: document.queryCommandState("insertOrderedList"),
      link: Boolean((anchor instanceof Element ? anchor : anchor?.parentElement)?.closest("a")),
    });
  }

  function publish() {
    const root = ref.current;
    if (!root) return;
    const clean = toEditableHtml(root.innerHTML);
    if (root.innerHTML !== clean) {
      const caret = caretOffset(root);
      root.innerHTML = clean;
      restoreCaret(root, caret);
    }
    const blank = !root.textContent && !root.querySelector("img, li");
    setEmpty(blank);
    onChange?.(blank ? "" : clean);
    readFormat();
  }

  function exec(command: string, value?: string) {
    ref.current?.focus();
    document.execCommand(command, false, value);
    publish();
  }

  function ask(kind: "link" | "image") {
    const selection = window.getSelection();
    range.current = selection?.rangeCount && ref.current?.contains(selection.anchorNode) ? selection.getRangeAt(0).cloneRange() : null;
    setAddress("");
    setBad(false);
    setAsking(asking === kind ? null : kind);
  }

  function insert() {
    const url = address.trim();
    if (!/^https?:\/\/\S+\.\S+/.test(url)) return setBad(true);
    const root = ref.current;
    const kind = asking;
    setAsking(null);
    if (!root) return;
    root.focus();
    const selection = window.getSelection();
    if (range.current) {
      selection?.removeAllRanges();
      selection?.addRange(range.current);
    }
    if (kind === "image") document.execCommand("insertHTML", false, `<img src="${escapeHtml(url)}" alt="">`);
    else if (!selection || selection.isCollapsed) document.execCommand("insertHTML", false, `<a href="${escapeHtml(url)}">${escapeHtml(url)}</a>&nbsp;`);
    else document.execCommand("createLink", false, url);
    publish();
  }

  function onPaste(event: React.ClipboardEvent<HTMLDivElement>) {
    event.preventDefault();
    const raw = event.clipboardData.getData("text/html") || event.clipboardData.getData("text/plain");
    document.execCommand("insertHTML", false, toEditableHtml(raw));
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    const command = { b: "bold", i: "italic", u: "underline" }[event.key.toLowerCase()];
    if (!command && event.key.toLowerCase() !== "k") return;
    event.preventDefault();
    event.stopPropagation();
    if (command) exec(command);
    else ask("link");
  }

  return (
    <div className="rich">
      <div className="rich__page" data-empty={empty} data-hint={t("bodyHint")}>
        <div
          ref={ref}
          contentEditable
          role="textbox"
          aria-multiline="true"
          aria-label={t("bodyHint")}
          onInput={publish}
          onPaste={onPaste}
          onKeyDown={onKeyDown}
          onKeyUp={readFormat}
          onMouseUp={readFormat}
          data-testid="rich-editor"
          className="rich__text"
          suppressContentEditableWarning
        />
      </div>
      <div className="rich__dock">
        {asking && (
          <form
            className="rich__ask"
            onSubmit={(event) => {
              event.preventDefault();
              insert();
            }}
          >
            <input autoFocus type="text" inputMode="url" value={address} placeholder={t("address")} aria-label={t(asking)} aria-invalid={bad} onChange={(event) => setAddress(event.target.value)} onKeyDown={(event) => event.key === "Escape" && setAsking(null)} />
            <button type="submit">{t("add")}</button>
            {bad && <p role="alert">{t("badAddress")}</p>}
          </form>
        )}
        <div className="rich__tools" role="toolbar" aria-label={t("tools")} onMouseDown={(event) => (event.target as Element).closest("select") || event.preventDefault()}>
          <select value={format.block} aria-label={t("text")} onChange={(event) => exec("formatBlock", event.target.value)}>
            {BLOCK_TOOLS.map((tool) => (
              <option key={tool.value} value={tool.value}>
                {t(tool.label)}
              </option>
            ))}
          </select>
          {INLINE_TOOLS.map((tool) => (
            <Tool key={tool.command} icon={tool.icon} label={t(tool.label)} active={format[tool.command]} onClick={() => exec(tool.command)} />
          ))}
          <i />
          <Tool icon="list" label={t("list")} active={format.list} onClick={() => exec("insertUnorderedList")} />
          <Tool icon="list-ordered" label={t("numbers")} active={format.orderedList} onClick={() => exec("insertOrderedList")} />
          <i />
          {format.link ? <Tool icon="unlink" label={t("unlink")} active onClick={() => exec("unlink")} /> : <Tool icon="link" label={t("link")} active={asking === "link"} onClick={() => ask("link")} />}
          <Tool icon="image" label={t("image")} active={asking === "image"} onClick={() => ask("image")} />
          <Tool
            icon="remove-formatting"
            label={t("clear")}
            active={false}
            onClick={() => {
              exec("removeFormat");
              exec("formatBlock", "P");
            }}
          />
        </div>
      </div>
    </div>
  );
}

function Tool({ active, onClick, label, icon }: { active: boolean; onClick: () => void; label: string; icon: string }) {
  return (
    <button type="button" onClick={onClick} title={label} aria-label={label} aria-pressed={active}>
      <Icon name={icon} />
    </button>
  );
}

function escapeHtml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
