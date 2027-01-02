import { httpError } from "../middleware/errors.js";

const MAX_SIZE = 768 * 1024;
const ALLOWED_PROTOCOLS = new Set(["https:", "http:"]);
const MAX_REDIRECTS = 4;

export function isBlockedHost(value) {
  const host = String(value || "").toLowerCase().replace(/\.$/, "");
  if (!host || host.startsWith("[")) return true;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) return true;
  return !host.includes(".") || /\.(?:local|localhost|internal|intranet|lan|home|corp)$/.test(host);
}

function checkedFeedUrl(value, base) {
  let url;
  try {
    url = new URL(value, base);
  } catch {
    throw httpError("INVALID_PARAMETER", 400, { detail: "url" });
  }
  if (!ALLOWED_PROTOCOLS.has(url.protocol) || isBlockedHost(url.hostname)) throw httpError("INVALID_PARAMETER", 400, { detail: "url" });
  return url;
}

function plain(value) {
  return String(value)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function atomLink(content) {
  const links = [...content.matchAll(/<link\b([^>]*)>/gi)].map((match) => match[1]);
  const chosen = links.find((attrs) => /rel=["']alternate["']/i.test(attrs)) || links.find((attrs) => !/rel=/i.test(attrs)) || links[0] || "";
  return plain(/href=["']([^"']+)["']/i.exec(chosen)?.[1] || "");
}

function extractText(tag, content, fallback = "") {
  const match = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i").exec(content);
  return match ? match[1] : fallback;
}

function extractFirst(tag, content) {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i");
  const m = re.exec(content);
  return m ? plain(m[1]) : "";
}

function parseRss(text) {
  const channel = extractText("channel", text, "");
  const feedTitle = extractFirst("title", channel) || extractFirst("title", text);
  const feedDescription = extractFirst("description", channel) || extractFirst("description", text) || "";
  const items = [];
  const matches = [...channel.matchAll(/<item(\s[^>]*)?>([\s\S]*?)<\/item>/gi)].slice(0, 24);
  for (const match of matches) {
    const content = match[2];
    items.push({
      title: extractFirst("title", content),
      link: extractFirst("link", content),
      description: extractFirst("description", content),
      pubDate: extractFirst("pubDate", content),
    });
  }
  if (!items.length) {
    const entryMatches = [...text.matchAll(/<entry(\s[^>]*)?>([\s\S]*?)<\/entry>/gi)].slice(0, 24);
    for (const match of entryMatches) {
      const content = match[2];
      items.push({
        title: extractFirst("title", content),
        link: atomLink(content) || extractFirst("link", content),
        description: extractFirst("summary", content) || extractFirst("content", content),
        pubDate: extractFirst("updated", content) || extractFirst("published", content),
      });
    }
  }
  return { title: feedTitle, description: feedDescription, items };
}

export async function rssRoute({ request, env, auth }) {
  if (!auth?.userId) throw httpError("AUTH_REQUIRED", 401);
  const url = new URL(request.url);
  const feedUrl = String(url.searchParams.get("url") || "").trim();
  if (!feedUrl) throw httpError("INVALID_PARAMETER", 400, { detail: "url" });

  let target = checkedFeedUrl(feedUrl);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const load = typeof env?.__TEST_FETCH__ === "function" ? env.__TEST_FETCH__ : fetch;
    const options = {
      method: "GET",
      headers: { accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, */*" },
      signal: controller.signal,
      redirect: "manual",
    };
    let response = await load(target.href, options);
    for (let hop = 0; hop < MAX_REDIRECTS && response.status >= 300 && response.status < 400 && response.headers.get("location"); hop += 1) {
      target = checkedFeedUrl(response.headers.get("location"), target);
      response = await load(target.href, options);
    }
    clearTimeout(timer);
    if (!response.ok) throw httpError("UPSTREAM_UNAVAILABLE", 502);
    const contentLength = Number(response.headers.get("content-length"));
    if (Number.isFinite(contentLength) && contentLength > MAX_SIZE) throw httpError("UPSTREAM_INVALID_RESPONSE", 502);
    const text = await response.text();
    if (text.length > MAX_SIZE) throw httpError("UPSTREAM_INVALID_RESPONSE", 502);
    const data = parseRss(text);
    return { data };
  } catch (error) {
    clearTimeout(timer);
    if (error?.code) throw error;
    if (error?.name === "AbortError") throw httpError("UPSTREAM_TIMEOUT", 504, { retryable: true });
    throw httpError("UPSTREAM_UNAVAILABLE", 503, { retryable: true });
  }
}
