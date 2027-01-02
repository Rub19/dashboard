"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MailMessage, MailAttachment } from "@/lib/hooks/useMail";
import { useSettings } from "@/components/SettingsProvider";
import { ASSISTANT_NAME } from "@/lib/brain/assistant";
import { mailCopy } from "@/lib/mail/copy";

const DANGEROUS_TAGS = new Set([
  "SCRIPT",
  "OBJECT",
  "EMBED",
  "APPLET",
  "FORM",
  "INPUT",
  "BUTTON",
  "TEXTAREA",
  "SELECT",
  "IFRAME",
  "FRAME",
  "FRAMESET",
  "META",
  "BASE",
  "NOSCRIPT",
]);

const SAFE_PROTOCOLS = ["http:", "https:", "mailto:", "tel:"];

export function isSafeUrl(rawUrl: string): boolean {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return false;
  if (/^data:image\/(png|jpeg|jpg|gif|svg\+xml|webp);base64,/i.test(trimmed)) {
    return true;
  }
  if (/^cid:/i.test(trimmed)) {
    return true;
  }
  if (trimmed.startsWith("//")) {
    return true;
  }
  try {
    const parsed = new URL(trimmed, "https://ethone.invalid/");
    return SAFE_PROTOCOLS.includes(parsed.protocol);
  } catch {
    return false;
  }
}

function resolveCidUrl(rawCid: string, attachments?: MailAttachment[]): string | null {
  if (!attachments || attachments.length === 0) return null;
  const clean = rawCid.replace(/^cid:\s*/i, "").replace(/[<>]/g, "").trim().toLowerCase();
  if (!clean) return null;
  const found = attachments.find((a) => {
    const fn = (a.filename || "").toLowerCase();
    return fn === clean || fn.includes(clean) || clean.includes(fn);
  });
  if (!found) return null;
  if (found.content) {
    return `data:${found.mime_type || "image/png"};base64,${found.content}`;
  }
  if (found.url) {
    return found.url;
  }
  return null;
}

function cleanStyleAttribute(styleValue: string): string {
  if (!styleValue) return "";
  if (/expression\s*\(|behavior\s*:|javascript\s*:/i.test(styleValue)) {
    return "";
  }
  return styleValue.replace(/url\(\s*['"]?http:\/\//gi, "url('https://");
}

function sanitizeEmailNode(node: Node, attachments?: MailAttachment[]) {
  if (node.nodeType === Node.COMMENT_NODE) {
    (node as ChildNode).remove();
    return;
  }
  if (node.nodeType === Node.TEXT_NODE) return;
  if (node.nodeType !== Node.ELEMENT_NODE) {
    (node as ChildNode).remove();
    return;
  }
  const el = node as Element;
  const tag = el.tagName.toUpperCase();

  if (DANGEROUS_TAGS.has(tag)) {
    el.remove();
    return;
  }

  Array.from(el.attributes).forEach((attr) => {
    const name = attr.name.toLowerCase();
    if (name.startsWith("on")) {
      el.removeAttribute(attr.name);
      return;
    }
    if (name === "href" || name === "src" || name === "action" || name === "poster") {
      if (!isSafeUrl(attr.value)) {
        el.removeAttribute(attr.name);
      }
    }
    if (name === "style") {
      const cleaned = cleanStyleAttribute(attr.value);
      if (cleaned) {
        el.setAttribute("style", cleaned);
      } else {
        el.removeAttribute("style");
      }
    }
  });

  if (tag === "IMG") {
    el.setAttribute("referrerpolicy", "no-referrer");
    el.setAttribute("loading", "eager");
    el.setAttribute("decoding", "async");
    const src = el.getAttribute("src") || "";
    if (src.startsWith("cid:")) {
      const resolved = resolveCidUrl(src, attachments);
      if (resolved) {
        el.setAttribute("src", resolved);
      }
    } else if (src.startsWith("http://")) {
      el.setAttribute("src", `https://${src.slice(7)}`);
    } else if (src.startsWith("//")) {
      el.setAttribute("src", `https:${src}`);
    }
    const srcset = el.getAttribute("srcset");
    if (srcset && srcset.includes("http://")) {
      el.setAttribute("srcset", srcset.replace(/http:\/\//gi, "https://"));
    }
  }

  if (tag === "A") {
    el.setAttribute("target", "_blank");
    el.setAttribute("rel", "noopener noreferrer");
    el.setAttribute("referrerpolicy", "no-referrer");
  }

  if (tag === "STYLE") {
    const cssText = el.textContent || "";
    if (/expression\s*\(|behavior\s*:|javascript\s*:|@import/i.test(cssText)) {
      el.textContent = "";
    }
    return;
  }

  Array.from(el.childNodes).forEach((child) => sanitizeEmailNode(child, attachments));
}

export function sanitizeEmailHtml(html: string, attachments?: MailAttachment[]): string {
  if (!html) return "";
  if (typeof window === "undefined" || typeof DOMParser === "undefined") {
    return html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
  }
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");
    sanitizeEmailNode(doc.body, attachments);
    if (doc.head) {
      Array.from(doc.head.childNodes).forEach((child) => {
        const el = child as Element;
        if (el.tagName && el.tagName.toUpperCase() === "STYLE") {
          sanitizeEmailNode(el, attachments);
        } else {
          el.remove();
        }
      });
    }
    const styles = doc.head ? doc.head.innerHTML : "";
    return `${styles}${doc.body.innerHTML}`;
  } catch {
    return "";
  }
}

const OWN_STYLE = /<table|<style|bgcolor=|background(-color)?\s*:|[\s;"']color\s*:/i;

function PlainText({ text }: { text: string }) {
  return (
    <div className="mail-text">
      {text.split("\n").map((line, index) => (
        <p key={index} data-quote={line.trimStart().startsWith(">")}>
          {line.split(/(https?:\/\/[^\s<]+)/g).map((part, place) =>
            /^https?:\/\//i.test(part) ? (
              <a key={place} href={part} target="_blank" rel="noopener noreferrer">
                {part}
              </a>
            ) : (
              part
            )
          )}
        </p>
      ))}
    </div>
  );
}

export default function MailBodyViewer({ msg }: { msg: MailMessage }) {
  const { settings } = useSettings();
  const t = mailCopy(settings.language, ASSISTANT_NAME);
  const html = msg.body_html || "";
  const text = msg.body_text || msg.snippet || "";
  const hasHtml = /<\/?[a-z][\s\S]*/i.test(html);
  const designed = OWN_STYLE.test(html);
  const [asText, setAsText] = useState(!hasHtml);
  const [paper, setPaper] = useState(designed);
  const [height, setHeight] = useState(160);
  const [colors, setColors] = useState({ bg: "#ffffff", ink: "#111827", dark: false });
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    setAsText(!hasHtml);
    setPaper(designed);
  }, [hasHtml, designed, msg.id]);

  useEffect(() => {
    const root = document.documentElement;
    const read = () => {
      const style = getComputedStyle(root);
      setColors({
        bg: style.getPropertyValue("--sheet").trim() || "#ffffff",
        ink: style.getPropertyValue("--text-primary").trim() || "#111827",
        dark: root.dataset.appearance !== "day",
      });
    };
    read();
    const watcher = new MutationObserver(read);
    watcher.observe(root, { attributes: true, attributeFilter: ["data-appearance", "data-theme", "style"] });
    return () => watcher.disconnect();
  }, []);

  const clean = useMemo(() => (hasHtml ? sanitizeEmailHtml(html, msg.attachments) : ""), [html, hasHtml, msg.attachments]);
  const { bg, ink, dark } = paper ? { bg: "#ffffff", ink: "#111827", dark: false } : colors;

  const srcDoc = useMemo(
    () => `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="referrer" content="no-referrer" />
  <meta name="color-scheme" content="${dark ? "dark" : "light"}" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src * data: blob: cid: https: http:; style-src 'unsafe-inline'; font-src * data:; media-src *;" />
  <base target="_blank" />
  <style>
    :root { color-scheme: ${dark ? "dark" : "light"}; }
    html { background: ${bg}; }
    body {
      margin: 0;
      padding: ${paper ? "20px" : "2px 0"};
      font: 17px/1.6 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: ${ink};
      background: ${bg};
      overflow-wrap: break-word;
    }
    *, *:before, *:after { box-sizing: border-box; }
    table { border-collapse: collapse; max-width: 100% !important; }
    img { max-width: 100% !important; height: auto; border: 0; vertical-align: middle; }
    a { color: ${paper ? "#1a56c4" : ink}; text-decoration: underline; }
    blockquote { margin: 1em 0; padding-left: 14px; border-left: 3px solid currentColor; opacity: 0.75; }
    pre, code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; white-space: pre-wrap; word-break: break-word; }
  </style>
</head>
<body>${clean}</body>
</html>`,
    [clean, bg, ink, dark, paper]
  );

  const fit = useCallback(() => {
    const body = frame.current?.contentDocument?.body;
    if (body) setHeight(Math.max(60, Math.ceil(body.getBoundingClientRect().height), body.scrollWidth > body.clientWidth ? body.scrollHeight : 0));
  }, []);

  const loaded = useCallback(() => {
    fit();
    const doc = frame.current?.contentDocument;
    doc?.querySelectorAll("img").forEach((image) => {
      image.addEventListener("load", fit);
      image.addEventListener("error", fit);
    });
    if (doc?.body && typeof ResizeObserver !== "undefined") new ResizeObserver(fit).observe(doc.body);
  }, [fit]);

  return (
    <div className="mail-body">
      {asText ? (
        text.trim() ? <PlainText text={text} /> : <p className="mail-body__empty">{t("emptyMail")}</p>
      ) : (
        <iframe
          ref={frame}
          title={`Message ${msg.id}`}
          srcDoc={srcDoc}
          sandbox="allow-popups allow-popups-to-escape-sandbox allow-same-origin"
          referrerPolicy="no-referrer"
          onLoad={loaded}
          data-paper={paper}
          style={{ height, colorScheme: dark ? "dark" : "light" }}
        />
      )}
      {hasHtml && (
        <div className="mail-body__views">
          {text.trim() && (
            <button type="button" onClick={() => setAsText((value) => !value)}>
              {t(asText ? "asHtml" : "asText")}
            </button>
          )}
          {!asText && (
            <button type="button" onClick={() => setPaper((value) => !value)}>
              {t(paper ? "asTheme" : "asOriginal")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
