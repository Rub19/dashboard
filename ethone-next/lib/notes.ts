export function stripMarkup(html: string): string {
  if (!html) return "";
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

export function wordCount(text: string): number {
  const clean = text.trim();
  if (!clean) return 0;
  return clean.split(/\s+/).length;
}

export function wordCountFromHtml(html: string): number {
  return wordCount(stripMarkup(html));
}

export type NoteRecord = { id: string; title: string; body?: string; createdAt?: string; updatedAt?: string; data?: Record<string, unknown> };
export type NoteSort = "recent" | "title" | "length";
export type NoteGroupId = "pinned" | "today" | "yesterday" | "week" | "older" | "all";

export const isPinned = (note: NoteRecord) => note.data?.pinned === true;
export const noteTime = (note: NoteRecord) => Date.parse(note.updatedAt || note.createdAt || "") || 0;

export function findNotes<T extends NoteRecord>(notes: T[], query: string): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return notes;
  return notes.filter((note) => {
    const text = `${note.title} ${stripMarkup(note.body ?? "")}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

export function groupNotes<T extends NoteRecord>(notes: T[], sort: NoteSort, now: Date): { id: NoteGroupId; notes: T[] }[] {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime();
  const week = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime();
  const order: Record<NoteSort, (a: T, b: T) => number> = {
    recent: (a, b) => noteTime(b) - noteTime(a),
    title: (a, b) => a.title.localeCompare(b.title),
    length: (a, b) => wordCountFromHtml(b.body ?? "") - wordCountFromHtml(a.body ?? ""),
  };
  const groups = new Map<NoteGroupId, T[]>((["pinned", "today", "yesterday", "week", "older", "all"] as const).map((id) => [id, []]));
  for (const note of [...notes].sort(order[sort])) {
    const at = noteTime(note);
    const id: NoteGroupId = isPinned(note) ? "pinned" : sort !== "recent" ? "all" : at >= midnight ? "today" : at >= yesterday ? "yesterday" : at >= week ? "week" : "older";
    groups.get(id)?.push(note);
  }
  return [...groups].filter(([, list]) => list.length).map(([id, list]) => ({ id, notes: list }));
}

export function htmlToMarkdown(html: string): string {
  const walk = (node: Node, list?: { kind: "ol" | "ul"; index: number }): string => {
    if (node.nodeType === 3) return node.textContent ?? "";
    if (node.nodeType !== 1) return "";
    const element = node as HTMLElement;
    const tag = element.tagName.toLowerCase();
    if (tag === "ul" || tag === "ol") {
      const rows = Array.from(element.children).map((child, index) => walk(child, { kind: tag, index: index + 1 }));
      return `${rows.join("\n")}\n\n`;
    }
    const inner = Array.from(element.childNodes).map((child) => walk(child)).join("");
    const wrap = (mark: string) => (inner.trim() ? `${mark}${inner}${mark}` : inner);
    switch (tag) {
      case "br": return "\n";
      case "h1": return `# ${inner.trim()}\n\n`;
      case "h2": return `## ${inner.trim()}\n\n`;
      case "h3": return `### ${inner.trim()}\n\n`;
      case "strong": case "b": return wrap("**");
      case "em": case "i": return wrap("_");
      case "s": case "strike": case "del": return wrap("~~");
      case "code": return element.parentElement?.tagName === "PRE" ? inner : wrap("`");
      case "pre": return `\`\`\`\n${inner.trimEnd()}\n\`\`\`\n\n`;
      case "blockquote": return `${inner.trim().split("\n").map((line) => `> ${line}`).join("\n")}\n\n`;
      case "a": return element.getAttribute("href") ? `[${inner}](${element.getAttribute("href")})` : inner;
      case "img": return `![${element.getAttribute("alt") ?? ""}](${element.getAttribute("src") ?? ""})`;
      case "li": return `${list?.kind === "ol" ? `${list.index}.` : "-"} ${inner.trim()}`;
      case "p": case "div": return `${inner}\n\n`;
      default: return inner;
    }
  };
  const body = new DOMParser().parseFromString(html, "text/html").body;
  return walk(body).replace(/\n{3,}/g, "\n\n").trim();
}
