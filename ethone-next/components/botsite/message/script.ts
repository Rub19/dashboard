export type Emoji = { id?: string; name?: string; animated?: boolean };
export type TextNode = { type: 10; content: string };
export type LinkButton = { type: 2; style: 5; label?: string; url: string; emoji?: Emoji };
export type MenuItem = { type: 26; style: 3; label: string; description?: string; url: string; emoji?: Emoji };
export type MenuNode = { type: 25; groups: { label?: string; components: MenuItem[] }[] };
export type RowNode = { type: 1; components: (LinkButton | MenuNode)[] };
export type ThumbNode = { type: 11; media: { url: string }; description?: string };
export type SectionNode = { type: 9; components: TextNode[]; accessory: ThumbNode | LinkButton | MenuNode };
export type GalleryNode = { type: 12; items: { media: { url: string }; description?: string }[] };
export type RuleNode = { type: 14; divider?: boolean; spacing?: 1 | 2 };
export type InnerNode = TextNode | RowNode | SectionNode | GalleryNode | RuleNode;
export type CollapseNode = { type: 24; items: { label: string; description?: string; expanded?: boolean; components: InnerNode[] }[] };
export type BoxNode = { type: 17; accent_color?: number | null; components: (InnerNode | CollapseNode)[] };
export type TopNode = BoxNode | InnerNode | CollapseNode;
export type Embed = {
  title?: string;
  description?: string;
  url?: string;
  color?: number;
  author?: { name: string; url?: string; icon_url?: string };
  footer?: { text: string; icon_url?: string };
  image?: { url: string };
  thumbnail?: { url: string };
  fields?: { name: string; value: string; inline?: boolean }[];
};
export type V2Script = { v2: true; components: TopNode[] };
export type EmbedScript = { v2: false; content?: string; embeds?: Embed[]; components?: RowNode[] };
export type Script = V2Script | EmbedScript;
export type Path = (string | number)[];

export const PREFIX = "etho1.";
const MAX_JSON = 64 * 1024;
const URL_RE = /^(https?:\/\/\S+|\{[a-z.]+\})$/i;
export const isUrl = (v: string) => URL_RE.test(v);

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Raw) : {});
const arr = (v: unknown, max: number): Raw[] => (Array.isArray(v) ? v.slice(0, max).map(obj) : []);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const opt = <K extends string>(key: K, value: string) => (value ? ({ [key]: value } as Record<K, string>) : {});
const color = (v: unknown) => (typeof v === "number" && v >= 0 && v <= 0xffffff ? Math.floor(v) : undefined);

function emoji(v: unknown): { emoji?: Emoji } {
  const e = obj(v);
  const id = /^\d{15,25}$/.test(str(e.id, 25)) ? str(e.id, 25) : "";
  const name = str(e.name, 64);
  return id || name ? { emoji: { ...opt("id", id), ...opt("name", name), ...(e.animated === true ? { animated: true } : {}) } } : {};
}

function control(n: Raw): LinkButton | MenuNode | null {
  if (n.type === 2 && n.style === 5) return { type: 2, style: 5, url: str(n.url, 2048), ...opt("label", str(n.label, 80)), ...emoji(n.emoji) };
  if (n.type !== 25) return null;
  const groups = arr(n.groups, 8)
    .map((g) => ({
      ...opt("label", str(g.label, 80)),
      components: arr(g.components, 8)
        .filter((i) => i.type === 26 && i.style === 3)
        .map((i): MenuItem => ({ type: 26, style: 3, label: str(i.label, 80), url: str(i.url, 2048), ...opt("description", str(i.description, 100)), ...emoji(i.emoji) })),
    }))
    .filter((g) => g.components.length);
  return groups.length ? { type: 25, groups } : null;
}

const present = <T,>(v: T | null): v is T => v !== null;

function node(n: Raw, depth: number): TopNode | null {
  switch (n.type) {
    case 10:
      return { type: 10, content: str(n.content, 4000) };
    case 1: {
      const components = arr(n.components, 5).map(control).filter(present);
      return components.length ? { type: 1, components } : null;
    }
    case 9: {
      const a = obj(n.accessory);
      const accessory: SectionNode["accessory"] | null = a.type === 11 ? { type: 11, media: { url: str(obj(a.media).url, 2048) }, ...opt("description", str(a.description, 1024)) } : control(a);
      const components = arr(n.components, 3).map((c): TextNode => ({ type: 10, content: str(c.content, 4000) }));
      return accessory && components.length ? { type: 9, components, accessory } : null;
    }
    case 12:
      return { type: 12, items: arr(n.items, 10).map((i) => ({ media: { url: str(obj(i.media).url, 2048) }, ...opt("description", str(i.description, 1024)) })) };
    case 14:
      return { type: 14, divider: n.divider !== false, spacing: n.spacing === 2 ? 2 : 1 };
    case 24: {
      if (depth > 1) return null;
      const items = arr(n.items, 10).map((i) => ({
        label: str(i.label, 100),
        ...opt("description", str(i.description, 100)),
        ...(i.expanded === true ? { expanded: true } : {}),
        components: arr(i.components, 20).map((c) => node(c, 2)).filter(present) as InnerNode[],
      }));
      return items.length ? { type: 24, items } : null;
    }
    case 17:
      if (depth > 0) return null;
      return { type: 17, ...(color(n.accent_color) !== undefined ? { accent_color: color(n.accent_color) } : {}), components: arr(n.components, 39).map((c) => node(c, 1)).filter(present) as BoxNode["components"] };
    default:
      return null;
  }
}

function embed(e: Raw): Embed {
  const author = obj(e.author);
  const footer = obj(e.footer);
  const image = str(obj(e.image).url, 2048);
  const thumb = str(obj(e.thumbnail).url, 2048);
  const fields = arr(e.fields, 25).map((f) => ({ name: str(f.name, 256), value: str(f.value, 1024), ...(f.inline === true ? { inline: true } : {}) }));
  return {
    ...opt("title", str(e.title, 256)),
    ...opt("description", str(e.description, 4096)),
    ...opt("url", str(e.url, 2048)),
    ...(color(e.color) !== undefined ? { color: color(e.color) } : {}),
    ...(author.name ? { author: { name: str(author.name, 256), ...opt("url", str(author.url, 2048)), ...opt("icon_url", str(author.icon_url, 2048)) } } : {}),
    ...(footer.text ? { footer: { text: str(footer.text, 2048), ...opt("icon_url", str(footer.icon_url, 2048)) } } : {}),
    ...(image ? { image: { url: image } } : {}),
    ...(thumb ? { thumbnail: { url: thumb } } : {}),
    ...(fields.length ? { fields } : {}),
  };
}

export function readScript(value: unknown): Script | null {
  const v = obj(value);
  if (v.v2 === true) return { v2: true, components: arr(v.components, 40).map((c) => node(c, 0)).filter(present) };
  if (v.v2 !== false) return null;
  return {
    v2: false,
    content: str(v.content, 2000),
    embeds: arr(v.embeds, 10).map(embed),
    components: arr(v.components, 5).map((c) => node(c, 0)).filter((c): c is RowNode => c?.type === 1),
  };
}

export function measure(s: Script): { nodes: number; chars: number } {
  let nodes = 0;
  let chars = 0;
  if (!s.v2) {
    for (const e of s.embeds ?? []) chars += [e.title, e.description, e.author?.name, e.footer?.text, ...(e.fields ?? []).flatMap((f) => [f.name, f.value])].join("").length;
    return { nodes: s.embeds?.length ?? 0, chars };
  }
  const walk = (n: Raw) => {
    nodes += 1;
    if (n.type === 10) chars += str(n.content, 5000).length;
    for (const c of arr(n.components, 99)) walk(c);
    if (n.accessory) walk(obj(n.accessory));
    for (const g of arr(n.groups, 99)) for (const c of arr(g.components, 99)) walk(c);
    if (n.type === 24) for (const i of arr(n.items, 99)) for (const c of arr(i.components, 99)) walk(c);
  };
  for (const c of s.components) walk(c as unknown as Raw);
  return { nodes, chars };
}

export type Issue = { path: Path; reason: "empty" | "text" | "url" | "label" | "nodes" | "chars" };

export function findIssues(s: Script): Issue[] {
  const out: Issue[] = [];
  const { nodes, chars } = measure(s);
  if (s.v2 && nodes > 40) out.push({ path: [], reason: "nodes" });
  if (chars > (s.v2 ? 4000 : 6000)) out.push({ path: [], reason: "chars" });
  const url = (path: Path, v: string) => {
    if (!isUrl(v)) out.push({ path, reason: "url" });
  };
  const check = (c: LinkButton | MenuNode, path: Path) => {
    if (c.type === 2) {
      url(path, c.url);
      if (!c.label && !c.emoji) out.push({ path, reason: "label" });
      return;
    }
    for (const g of c.groups)
      for (const i of g.components) {
        url(path, i.url);
        if (!i.label) out.push({ path, reason: "label" });
      }
  };
  const walk = (n: TopNode, path: Path) => {
    if (n.type === 10 && !n.content.trim()) out.push({ path, reason: "text" });
    if (n.type === 1) n.components.forEach((c, i) => check(c, [...path, "components", i]));
    if (n.type === 9) {
      n.components.forEach((c, i) => walk(c, [...path, "components", i]));
      if (n.accessory.type === 11) url([...path, "accessory"], n.accessory.media.url);
      else check(n.accessory, [...path, "accessory"]);
    }
    if (n.type === 12) {
      if (!n.items.length) out.push({ path, reason: "empty" });
      n.items.forEach((i) => url(path, i.media.url));
    }
    if (n.type === 17) {
      if (!n.components.length) out.push({ path, reason: "empty" });
      n.components.forEach((c, i) => walk(c, [...path, "components", i]));
    }
    if (n.type === 24)
      n.items.forEach((it, i) => {
        if (!it.label) out.push({ path, reason: "label" });
        if (!it.components.length) out.push({ path, reason: "empty" });
        it.components.forEach((c, j) => walk(c, [...path, "items", i, "components", j]));
      });
  };
  if (s.v2) {
    if (!s.components.length) out.push({ path: [], reason: "empty" });
    s.components.forEach((c, i) => walk(c, ["components", i]));
    return out;
  }
  if (!s.content?.trim() && !s.embeds?.length) out.push({ path: [], reason: "empty" });
  s.embeds?.forEach((e, i) => {
    const path = ["embeds", i];
    if (!e.title && !e.description && !e.author && !e.footer && !e.image && !e.thumbnail && !e.fields?.length) out.push({ path, reason: "empty" });
    for (const u of [e.url, e.image?.url, e.thumbnail?.url, e.author?.url, e.author?.icon_url, e.footer?.icon_url]) if (u) url(path, u);
    if (e.fields?.some((f) => !f.name.trim() || !f.value.trim())) out.push({ path, reason: "text" });
  });
  s.components?.forEach((c, i) => walk(c, ["components", i]));
  return out;
}

export function getAt(root: unknown, path: Path): unknown {
  return path.reduce<unknown>((o, k) => (typeof o === "object" && o !== null ? (o as Record<string | number, unknown>)[k] : undefined), root);
}

export function update<T>(root: T, path: Path, change: (value: never, parent: never, key: string | number) => void): T {
  const copy = structuredClone(root);
  const key = path[path.length - 1];
  const parent = getAt(copy, path.slice(0, -1));
  change(getAt(copy, path) as never, parent as never, key);
  return copy;
}

export function setAt<T>(root: T, path: Path, value: unknown): T {
  return update(root, path, (_v, parent: Record<string | number, unknown>, key) => {
    if (value === undefined || value === "") delete parent[key];
    else parent[key] = value;
  });
}

export function removeAt<T>(root: T, path: Path): T {
  return update(root, path, (_v, parent: unknown[], key) => void parent.splice(Number(key), 1));
}

export function moveAt<T>(root: T, path: Path, by: number): T {
  return update(root, path, (_v, parent: unknown[], key) => {
    const to = Number(key) + by;
    if (to < 0 || to >= parent.length) return;
    parent.splice(to, 0, parent.splice(Number(key), 1)[0]);
  });
}

const toBase64Url = (bytes: Uint8Array) => {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

export async function encodeScript(script: Script): Promise<string> {
  const stream = new Blob([JSON.stringify(script)]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return PREFIX + toBase64Url(new Uint8Array(await new Response(stream).arrayBuffer()));
}

export async function decodeScript(raw: string): Promise<Script | null> {
  const code = raw.trim().replace(/^https:\/\/\S*#/, "");
  if (!code.startsWith(PREFIX)) return null;
  try {
    const bin = atob(code.slice(PREFIX.length).replace(/-/g, "+").replace(/_/g, "/"));
    const reader = new Blob([Uint8Array.from(bin, (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
    const decoder = new TextDecoder();
    let json = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      json += decoder.decode(value, { stream: true });
      if (json.length > MAX_JSON) {
        void reader.cancel();
        return null;
      }
    }
    return readScript(JSON.parse(json + decoder.decode()));
  } catch {
    return null;
  }
}

export function toEmoji(raw: string): Emoji | undefined {
  const custom = raw.trim().match(/^<(a?):(\w+):(\d{15,25})>$/);
  if (custom) return { id: custom[3], name: custom[2], ...(custom[1] ? { animated: true } : {}) };
  return raw.trim() ? { name: raw.trim().slice(0, 64) } : undefined;
}

export const fromEmoji = (e?: Emoji) => (e?.id ? `<${e.animated ? "a" : ""}:${e.name ?? "emoji"}:${e.id}>` : (e?.name ?? ""));
